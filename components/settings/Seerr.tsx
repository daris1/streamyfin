import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useAtom, useAtomValue } from "jotai";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";
import { toast } from "sonner-native";
import { useIntegrationHeaders } from "@/hooks/useIntegrationHeaders";
import { SeerrApi, useSeerr } from "@/hooks/useSeerr";
import { apiAtom, userAtom } from "@/providers/JellyfinProvider";
import { useSettings } from "@/utils/atoms/settings";
import { markExpectedError } from "@/utils/errors";
import { writeErrorLog } from "@/utils/log";
import { storage } from "@/utils/mmkv";
import { deleteSeerrPassword } from "@/utils/seerrPassword";
import {
  isQuickConnectEnabled,
  seerrPasswordNeeded,
  signInWithQuickConnect,
} from "@/utils/seerrQuickConnect";
import { seerrProbe } from "@/utils/serverUrl/probes/seerr";
import { resolveServerUrl } from "@/utils/serverUrl/resolve";
import { store } from "@/utils/store";
import { Button } from "../Button";
import { Input } from "../common/Input";
import { PluginConnection } from "./PluginConnection";
import {
  connectionModeAtom,
  pluginAddress,
} from "@/utils/jellyfin/pluginAddresses";
import { endpoint } from "@/utils/jellyfin/connectionProfiles";
import { SettingSwitch } from "../common/SettingSwitch";
import { Text } from "../common/Text";
import { ListGroup } from "../list/ListGroup";
import { ListItem } from "../list/ListItem";

export const SeerrSettings = () => {
  const { seerrUser, setSeerrUser, clearAllSeerrData, session, connected } =
    useSeerr(true);
  const mode = useAtomValue(connectionModeAtom);
  const qc = useQueryClient();

  const { t } = useTranslation();

  const [user] = useAtom(userAtom);
  const [api] = useAtom(apiAtom);
  const { settings, updateSettings, pluginSettings } = useSettings();
  const apiKeyLocked = pluginSettings?.seerrApiKey?.locked === true;
  const urlLocked =
    pluginSettings?.seerrServerUrl?.locked === true ||
    (apiKeyLocked && !!pluginSettings?.seerrServerUrl?.value);

  const [seerrPassword, setSeerrPassword] = useState<string | undefined>(
    undefined,
  );
  const [seerrApiKeyInput, setSeerrApiKeyInput] = useState<string>(
    settings?.seerrApiKey ?? "",
  );

  // The stored key can change after mount (plugin settings load async, and a
  // login rewrites it). Keep the field in sync so what's on screen is always
  // the key that a password login would clear — otherwise a stored key could
  // be wiped invisibly behind an empty-looking input.
  useEffect(() => {
    setSeerrApiKeyInput(settings?.seerrApiKey ?? "");
  }, [settings?.seerrApiKey]);

  const [local, setLocal] = useState(settings?.seerrServerUrl ?? "");
  const [tailscale, setTailscale] = useState(settings?.seerrTailscaleUrl ?? "");
  useEffect(() => {
    setLocal(settings?.seerrServerUrl ?? "");
    setTailscale(settings?.seerrTailscaleUrl ?? "");
  }, [settings?.seerrServerUrl, settings?.seerrTailscaleUrl]);
  const address = urlLocked
    ? settings?.seerrServerUrl
    : pluginAddress(mode, local.trim(), tailscale.trim());
  const ready = connected && address === settings?.activeSeerrUrl;
  useEffect(() => {
    setSeerrPassword(undefined);
  }, [address]);

  // Kept through the next attempt, unlike the mutation's own error, so the
  // password field does not vanish while that attempt runs.
  const [signInFailed, setSignInFailed] = useState(false);

  const { headers: customHeaders } = useIntegrationHeaders("seerr");

  const loginToSeerrMutation = useMutation({
    mutationFn: async () => {
      // Everything thrown in this mutation is a user-facing outcome of what
      // they typed (or didn't) — surfaced by onError's toast, never Sentry.
      if (!user?.Name)
        throw markExpectedError(
          new Error("Missing required information for login"),
        );

      if (!address) throw markExpectedError(new Error("Missing server url"));
      const remoteActive =
        !urlLocked &&
        !!tailscale.trim() &&
        (mode === "tailscale" || !local.trim());
      const other = endpoint(remoteActive ? local : tailscale);
      if (!urlLocked && other === undefined)
        throw markExpectedError(new Error(t("plugin_connection.invalid")));

      let finalUrl = address;
      if (!urlLocked && address !== settings?.activeSeerrUrl) {
        const resolved = await resolveServerUrl(address, seerrProbe, {
          headers: customHeaders,
        });
        if (!resolved.ok)
          throw markExpectedError(new Error("Invalid server url"));
        finalUrl = resolved.url;
      }
      const addresses = urlLocked
        ? {}
        : {
            seerrServerUrl: remoteActive ? other : finalUrl,
            seerrTailscaleUrl: remoteActive ? finalUrl : other,
          };

      // An API key signs in via the Seerr account linked to the Jellyfin user
      // — no password involved. Falls back to the classic password login.
      const apiKey = apiKeyLocked
        ? settings?.seerrApiKey
        : seerrApiKeyInput.trim() || undefined;

      const startedFor = user.Id;
      const stillCurrent = () =>
        store.get(userAtom)?.Id === startedFor &&
        store.get(connectionModeAtom) === mode;
      if (!stillCurrent())
        throw markExpectedError(new Error("Signed-in account changed"));
      const seerrTempApi = new SeerrApi(
        finalUrl,
        customHeaders,
        apiKey,
        stillCurrent,
      );
      if (
        seerrUser &&
        user.Id &&
        !seerrPassword &&
        (await seerrTempApi.connected(seerrUser.id, user.Id))
      ) {
        return { user: seerrUser, addresses, apiKey };
      }
      const testResult = await seerrTempApi.test({ force: true });
      if (!testResult.isValid)
        throw markExpectedError(new Error("Invalid server url"));

      // Quick Connect before either credential: it needs neither, and when it
      // opens a session there is no reason for a key or a password to be on
      // this device at all.
      if (api) {
        const quickConnected = await signInWithQuickConnect(
          seerrTempApi,
          api,
          stillCurrent,
        );
        if (quickConnected)
          return {
            user: quickConnected,
            addresses,
            // A key the plugin locked stays the plugin's to manage. One typed
            // here is dropped, because nothing reads it any more.
            apiKey: apiKeyLocked ? apiKey : undefined,
          };
      }

      // Neither credential for an account that has since been left: replayed
      // now, it would sign the next user in as the previous one.
      if (!stillCurrent())
        throw markExpectedError(new Error("Signed-in account changed"));

      if (apiKey) {
        if (!user.Id)
          throw markExpectedError(
            new Error("Missing required information for login"),
          );
        const loggedInUser = await seerrTempApi.loginWithApiKey(user.Id);
        return { user: loggedInUser, addresses, apiKey };
      }

      // The form did not ask for a password and Quick Connect did not sign
      // in. Seerr hands the password to Jellyfin as a login for the user's
      // own account, so the empty one would be a failed login there, counted
      // towards the account's lockout. Failing here brings the field up
      // instead. Once it is on screen an empty password is sent as typed: a
      // Jellyfin account can have none.
      if (!seerrPassword && !askPassword)
        throw markExpectedError(new Error("Password needed"));

      const loggedInUser = await seerrTempApi.login(
        user.Name,
        seerrPassword || "",
      );
      return { user: loggedInUser, addresses, apiKey: undefined };
    },
    onSuccess: ({ user: loggedInUser, addresses, apiKey }) => {
      if (
        store.get(userAtom)?.Id !== user?.Id ||
        store.get(connectionModeAtom) !== mode
      )
        return;
      setSignInFailed(false);
      setSeerrUser(loggedInUser);
      updateSettings({ ...addresses, seerrApiKey: apiKey });
      void qc.invalidateQueries({
        queryKey: ["seerr"],
        refetchType: address === settings?.activeSeerrUrl ? "active" : "none",
      });
    },
    onError: (error) => {
      setSignInFailed(true);
      toast.error(
        error.message === t("plugin_connection.invalid")
          ? error.message
          : t("seerr.failed_to_login"),
      );
    },
    onSettled: () => {
      setSeerrPassword(undefined);
    },
  });

  // Signing in tries Quick Connect first: on a server that has it, neither
  // the password nor the key that stands in for it is read, so the form does
  // not ask for them.
  const { data: quickConnectEnabled } = useQuery({
    queryKey: ["jellyfin", "quickConnectEnabled", api?.basePath],
    queryFn: async () => (api ? isQuickConnectEnabled(api) : false),
    enabled: !!api && !ready,
    staleTime: 5 * 60 * 1000,
  });
  const showCredentials =
    !seerrUser || signInFailed || (session?.isFetched && !ready);
  const askPassword =
    showCredentials &&
    !apiKeyLocked &&
    seerrPasswordNeeded(quickConnectEnabled, signInFailed);

  const clearData = () => {
    clearAllSeerrData().finally(() => {
      setSeerrUser(undefined);
      setSeerrPassword(undefined);
      setSeerrApiKeyInput("");
      setLocal("");
      setTailscale("");
    });
  };

  return (
    <View>
      <PluginConnection
        local={urlLocked ? (settings?.seerrServerUrl ?? "") : local}
        tailscale={urlLocked ? (settings?.seerrServerUrl ?? "") : tailscale}
        setLocal={setLocal}
        setTailscale={setTailscale}
        locked={urlLocked}
        busy={loginToSeerrMutation.isPending}
        checking={session?.isFetching}
        connected={ready}
        onConnect={() => loginToSeerrMutation.mutate()}
      >
        {showCredentials && (
          <View>
            {apiKeyLocked ? (
              <Text className='text-xs opacity-50 mb-2'>
                {t("home.settings.plugins.seerr.api_key_from_admin", {
                  username: user?.Name,
                })}
              </Text>
            ) : (
              <>
                {askPassword ? (
                  <>
                    <Text className='text-sm font-medium mb-2'>
                      {t("home.settings.plugins.seerr.password")}
                    </Text>
                    <Input
                      className='bg-neutral-800 rounded-xl p-3 text-white'
                      focusable={true}
                      placeholder={t(
                        "home.settings.plugins.seerr.password_placeholder",
                        { username: user?.Name },
                      )}
                      value={seerrPassword}
                      keyboardType='default'
                      secureTextEntry={true}
                      returnKeyType='done'
                      autoCapitalize='none'
                      textContentType='password'
                      onChangeText={setSeerrPassword}
                      editable={!loginToSeerrMutation.isPending}
                    />
                  </>
                ) : (
                  <Text className='text-xs opacity-50 mb-2'>
                    {t("home.settings.plugins.seerr.credentials_not_needed")}
                  </Text>
                )}
                {askPassword && (
                  <>
                    <Text className='text-sm font-medium mb-2 mt-4'>
                      {t("home.settings.plugins.seerr.api_key")}
                    </Text>
                    <Text className='text-xs opacity-50 mb-2'>
                      {t("home.settings.plugins.seerr.api_key_hint")}
                    </Text>
                    <Input
                      className='bg-neutral-800 rounded-xl p-3 text-white'
                      placeholder={t(
                        "home.settings.plugins.seerr.api_key_placeholder",
                      )}
                      value={seerrApiKeyInput}
                      keyboardType='default'
                      secureTextEntry={true}
                      returnKeyType='done'
                      autoCapitalize='none'
                      autoCorrect={false}
                      onChangeText={setSeerrApiKeyInput}
                      editable={!loginToSeerrMutation.isPending}
                    />
                  </>
                )}
              </>
            )}
          </View>
        )}
      </PluginConnection>
      {seerrUser && (
        <>
          <ListGroup title={"Seerr"}>
            <ListItem
              title={t("home.settings.plugins.seerr.total_media_requests")}
              value={seerrUser?.requestCount?.toString()}
            />
            <ListItem
              title={t("home.settings.plugins.seerr.movie_quota_limit")}
              value={
                seerrUser?.movieQuotaLimit?.toString() ??
                t("home.settings.plugins.seerr.unlimited")
              }
            />
            <ListItem
              title={t("home.settings.plugins.seerr.movie_quota_days")}
              value={
                seerrUser?.movieQuotaDays?.toString() ??
                t("home.settings.plugins.seerr.unlimited")
              }
            />
            <ListItem
              title={t("home.settings.plugins.seerr.tv_quota_limit")}
              value={
                seerrUser?.tvQuotaLimit?.toString() ??
                t("home.settings.plugins.seerr.unlimited")
              }
            />
            <ListItem
              title={t("home.settings.plugins.seerr.tv_quota_days")}
              value={
                seerrUser?.tvQuotaDays?.toString() ??
                t("home.settings.plugins.seerr.unlimited")
              }
            />
          </ListGroup>

          {/* Only meaningful when the plugin supplies the URL — that is the
                only case in which the password is stored at all. */}
          {pluginSettings?.seerrServerUrl?.value ? (
            <ListGroup
              className='mt-4'
              title={t("home.settings.plugins.seerr.auto_login_title")}
              description={
                <Text className='text-xs text-neutral-500'>
                  {t("home.settings.plugins.seerr.auto_login_description")}
                </Text>
              }
            >
              <ListItem
                title={t("home.settings.plugins.seerr.auto_login_title")}
              >
                <SettingSwitch
                  value={settings?.autoLoginSeerr !== false}
                  onValueChange={(value) => {
                    updateSettings({ autoLoginSeerr: value });
                    // Opting out also forgets the already-stored password —
                    // the flag alone would leave the secret on the device.
                    const jellyfinUrl = storage.getString("serverUrl");
                    if (!value && jellyfinUrl && user?.Id) {
                      deleteSeerrPassword(jellyfinUrl, user.Id).catch((e) =>
                        writeErrorLog(`Failed to delete Seerr password: ${e}`),
                      );
                    }
                  }}
                />
              </ListItem>
            </ListGroup>
          ) : null}

          <View className='p-4'>
            <Button color='red' onPress={clearData}>
              {t("home.settings.plugins.seerr.reset_seerr_config_button")}
            </Button>
          </View>
        </>
      )}
    </View>
  );
};
