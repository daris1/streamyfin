import { Ionicons } from "@expo/vector-icons";
import { useAtomValue } from "jotai";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, TextInput, View } from "react-native";
import { toast } from "sonner-native";
import { Text } from "@/components/common/Text";
import { ListGroup } from "@/components/list/ListGroup";
import { ListItem } from "@/components/list/ListItem";
import { QualityPicker } from "@/components/settings/QualityPicker";
import { SettingsPage } from "@/components/settings/SettingsPage";
import { Colors } from "@/constants/Colors";
import useRouter from "@/hooks/useAppRouter";
import { useNetworkStatus } from "@/providers/NetworkStatusProvider";
import { settingsAtom, useSettings } from "@/utils/atoms/settings";
import { checkJellyfinServer } from "@/utils/jellyfin/checkServer";
import { endpoint, profilesFor } from "@/utils/jellyfin/connectionProfiles";
import { savedAddresses } from "@/utils/jellyfin/serverAddresses";
import { storage } from "@/utils/mmkv";
import { addServerToList } from "@/utils/secureCredentials";

export default function NetworkSettingsPage() {
  const { t } = useTranslation();
  const router = useRouter();
  const {
    active,
    serverConnected,
    loading,
    switchAddress,
    reloadAddress,
    selected,
  } = useNetworkStatus();
  const key = storage.getString("serverUrl") ?? "";
  const pair = savedAddresses(key);
  const { settings, pluginSettings } = useSettings();
  const legacy = useAtomValue(settingsAtom)?.defaultBitrate;
  const locked = pluginSettings?.defaultBitrate?.locked;
  const [profiles, setProfiles] = useState(() => profilesFor(pair, legacy));
  const [urls, setUrls] = useState(() => ({
    local: pair?.local ?? key,
    tailscale: pair?.tailscale ?? "",
  }));
  const [saving, setSaving] = useState(false);
  const [pending, setPending] = useState(false);
  const busy = saving || loading;
  const dirty =
    urls.local !== (pair?.local ?? key) ||
    urls.tailscale !== (pair?.tailscale ?? "") ||
    (["local", "tailscale"] as const).some(
      (k) => profiles[k].key !== profilesFor(pair, legacy)[k].key,
    );
  useEffect(() => {
    if (pending && !busy) {
      setPending(false);
      if (serverConnected === false) router.replace("/(auth)/(tabs)/(home)");
    }
  }, [pending, busy, serverConnected, router]);
  const save = async () => {
    const local = endpoint(urls.local),
      tailscale = endpoint(urls.tailscale);
    if (
      local === undefined ||
      tailscale === undefined ||
      local === tailscale ||
      !(active === "local" ? local : tailscale)
    ) {
      toast.error(t("preferences.invalid"));
      return;
    }
    setSaving(true);
    try {
      const next = { local, tailscale };
      const id =
        pair?.id || (await checkJellyfinServer(key, undefined, 3000))?.id;
      if (
        !id ||
        (next[active] !== (pair?.[active] ?? key) &&
          (await checkJellyfinServer(next[active], undefined, 3000))?.id !== id)
      ) {
        toast.error(t("preferences.verify"));
        return;
      }
      if (key !== storage.getString("serverUrl")) return;
      addServerToList(key, undefined, {
        ...next,
        id,
        selected: active,
        profiles,
      });
      setUrls(next);
      await reloadAddress();
      setPending(true);
      toast.success(t("preferences.saved"));
    } catch {
      toast.error(t("preferences.verify"));
    } finally {
      setSaving(false);
    }
  };
  const current =
    active === "local" ? t("preferences.local") : t("preferences.tailscale");
  return (
    <SettingsPage>
      <ListGroup title={t("preferences.active")} className='mb-5'>
        <ListItem
          icon={active === "local" ? "home-outline" : "wifi-outline"}
          title={current}
          subtitle={
            loading || serverConnected === null
              ? t("server_url.resolving")
              : serverConnected
                ? t("preferences.connected")
                : t("server_url.unreachable")
          }
        />
        {selected && (
          <ListItem
            icon='swap-horizontal-outline'
            title={
              active === "local"
                ? t("home.switch_to_tailscale")
                : t("home.switch_to_local")
            }
            disabled={busy || dirty}
            onPress={async () => {
              await switchAddress();
              setPending(true);
            }}
          />
        )}
      </ListGroup>
      {(["local", "tailscale"] as const).map((kind) => {
        const local = kind === "local";
        const label = local
          ? t("preferences.local_url")
          : t("preferences.tailscale_url");
        return (
          <ListGroup
            key={kind}
            title={
              local
                ? t("preferences.local_network")
                : t("preferences.tailscale")
            }
            className='mb-5'
          >
            <View className='p-4'>
              <View className='flex-row items-center gap-3 mb-3'>
                <Ionicons
                  name={local ? "home-outline" : "globe-outline"}
                  size={20}
                  color={Colors.primary}
                />
                <Text className='shrink'>{label}</Text>
              </View>
              <TextInput
                accessibilityLabel={label}
                value={urls[kind]}
                editable={!busy}
                onChangeText={(value) =>
                  setUrls((prev) => ({ ...prev, [kind]: value }))
                }
                autoCorrect={false}
                autoCapitalize='none'
                keyboardType='url'
                className='rounded-xl bg-neutral-800 p-3 text-white text-base'
              />
            </View>
            <ListItem
              title={t("home.settings.other.default_quality")}
              disabledByAdmin={locked}
            >
              <QualityPicker
                value={(locked && settings.defaultBitrate) || profiles[kind]}
                disabled={busy || locked}
                onChange={(value) =>
                  setProfiles((prev) => ({ ...prev, [kind]: value }))
                }
              />
            </ListItem>
          </ListGroup>
        );
      })}
      <Pressable
        accessibilityRole='button'
        disabled={busy}
        onPress={save}
        className='items-center rounded-xl p-4'
        style={{ backgroundColor: Colors.primary, opacity: busy ? 0.5 : 1 }}
      >
        <Text className='font-semibold'>{t("preferences.save")}</Text>
      </Pressable>
    </SettingsPage>
  );
}
