import { Input } from "@/components/common/Input";
import { PluginConnection } from "@/components/settings/PluginConnection";
import { pluginAddress } from "@/utils/jellyfin/pluginAddresses";
import { useDismissKeyboardOnLeave } from "@/hooks/useDismissKeyboardOnLeave";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";
import { toast } from "sonner-native";
import { SettingSwitch } from "@/components/common/SettingSwitch";
import { Text } from "@/components/common/Text";
import { ListGroup } from "@/components/list/ListGroup";
import { ListItem } from "@/components/list/ListItem";
import { SettingsPage } from "@/components/settings/SettingsPage";
import useRouter from "@/hooks/useAppRouter";
import { useDiskovarr } from "@/hooks/useDiskovarr";
import { serverAddress } from "@/utils/diskovarr/client";

export default function DiskovarrPage() {
  useDismissKeyboardOnLeave();
  const d = useDiskovarr();
  const router = useRouter();
  const { t } = useTranslation();
  const [input, setInput] = useState(d.local);
  const [remote, setRemote] = useState(d.tailscale);
  const [password, setPassword] = useState("");
  const [login, setLogin] = useState(false);
  const [busy, setBusy] = useState(false);
  const local = serverAddress(input);
  const tailscale = serverAddress(remote);
  const address = pluginAddress(d.mode, local, tailscale);
  useEffect(() => {
    setLogin(false);
    setPassword("");
  }, [d.mode]);
  const ready = d.ready && address === d.address;
  function edit(set: (value: string) => void) {
    return (value: string) => {
      set(value);
      setPassword("");
      setLogin(false);
    };
  }
  async function connect() {
    if (busy) return;
    if (!address || (input.trim() && !local) || (remote.trim() && !tailscale))
      return toast.error(t("plugin_connection.invalid"));
    setBusy(true);
    try {
      const client = d.forServer(address);
      if (address !== d.address && !(await client.supportsJellyfin()))
        return toast.error(t("diskovarr.failed"));
      d.setUrl(local);
      d.setTailscale(tailscale);
      if (login && address === d.address) {
        setPassword("");
        await client.login(password);
      }
      const connected =
        address === d.address
          ? (await d.session.refetch({ throwOnError: true })).data
          : await client.connected();
      if (
        !connected &&
        address === d.address &&
        !(await client.supportsJellyfin())
      )
        return toast.error(t("diskovarr.failed"));
      setLogin(!connected);
      if (connected) toast.success(t("plugin_connection.connected"));
    } catch {
      toast.error(t("diskovarr.failed"));
    } finally {
      setBusy(false);
    }
  }
  async function refresh() {
    setBusy(true);
    try {
      const pool = await d.refresh();
      if (pool) toast.success(t("diskovarr.refreshed"));
      else toast.info(t("diskovarr.preparing"));
    } catch {
      toast.error(t("diskovarr.failed"));
    } finally {
      setBusy(false);
    }
  }
  return (
    <SettingsPage>
      <ListGroup className='mb-6'>
        <ListItem icon='sparkles-outline' title={t("diskovarr.enable")}>
          <SettingSwitch
            disabled={busy}
            value={d.enabled}
            onValueChange={(on) => {
              d.setToggle(on ? "1" : "0");
              setLogin(false);
              setPassword("");
            }}
          />
        </ListItem>
      </ListGroup>
      <PluginConnection
        local={input}
        tailscale={remote}
        setLocal={edit(setInput)}
        setTailscale={edit(setRemote)}
        busy={busy}
        disabled={!d.enabled}
        connected={ready}
        checking={d.session.isFetching}
        onAccount={
          d.configured && address === d.address
            ? () => setLogin(true)
            : undefined
        }
        onConnect={connect}
      >
        {login && d.enabled && address === d.address && (
          <View className='gap-2'>
            <Text>{t("diskovarr.sign_in", { name: d.user?.Name })}</Text>
            <Text className='text-neutral-400'>{t("diskovarr.confirm")}</Text>
            {address.startsWith("http:") && (
              <Text className='text-orange-300'>{t("diskovarr.http")}</Text>
            )}
            <Input
              className='bg-neutral-800 rounded-xl p-3 text-white'
              secureTextEntry
              autoCapitalize='none'
              autoCorrect={false}
              value={password}
              onChangeText={setPassword}
              placeholder={t("diskovarr.password")}
              placeholderTextColor='#999'
              onSubmitEditing={connect}
              editable={!busy}
            />
          </View>
        )}
      </PluginConnection>
      <ListGroup title={t("diskovarr.personal")}>
        <ListItem
          title={t("diskovarr.taste")}
          icon='options-outline'
          showArrow
          disabled={!ready}
          onPress={() => router.push("/settings/plugins/diskovarr/taste")}
        />
        <ListItem
          title={t("diskovarr.refresh")}
          icon='refresh-outline'
          disabled={!ready || busy}
          onPress={refresh}
        />
      </ListGroup>
    </SettingsPage>
  );
}
