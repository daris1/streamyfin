import { useState } from "react";
import { useTranslation } from "react-i18next";
import { ActivityIndicator, Pressable, TextInput, View } from "react-native";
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
  const d = useDiskovarr();
  const router = useRouter();
  const { t } = useTranslation();
  const [input, setInput] = useState(d.address);
  const [password, setPassword] = useState("");
  const [login, setLogin] = useState(false);
  const [busy, setBusy] = useState(false);
  const address = serverAddress(input);
  const ready = d.ready && address === d.address;
  async function test() {
    if (busy) return;
    if (!address) return toast.error(t("diskovarr.invalid"));
    setBusy(true);
    try {
      if (address !== d.address) {
        if (!(await d.forServer(address).supportsJellyfin()))
          return toast.error(t("diskovarr.failed"));
        d.setUrl(address);
        setLogin(!(await d.forServer(address).connected()));
        return;
      }
      if (login) {
        setPassword("");
        await d.client.login(password);
        setLogin(false);
      }
      const result = await d.session.refetch({ throwOnError: true });
      if (!result.data) {
        if (!(await d.client.supportsJellyfin()))
          return toast.error(t("diskovarr.failed"));
        setLogin(true);
      } else toast.success(t("diskovarr.connected"));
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
      <ListGroup title={t("preferences.connection")}>
        <View className='p-4 gap-3'>
          <Text>{t("diskovarr.address")}</Text>
          <TextInput
            accessibilityLabel={t("diskovarr.address")}
            className='bg-neutral-800 rounded-xl p-3 text-white'
            autoCorrect={false}
            autoCapitalize='none'
            keyboardType='url'
            placeholder='http://192.168.x.x:3232'
            placeholderTextColor='#999'
            editable={!busy}
            value={input}
            onChangeText={(v) => {
              setInput(v);
              setPassword("");
              setLogin(false);
            }}
            onEndEditing={() => {
              if (address || !input.trim()) d.setUrl(address);
            }}
          />
        </View>
        <ListItem
          title={t("diskovarr.account")}
          onPress={() => setLogin(true)}
          disabled={busy || !d.configured || !address || address !== d.address}
        >
          <Text className={ready ? "text-green-400" : "text-neutral-400"}>
            {ready ? t("diskovarr.connected") : t("diskovarr.offline")}
          </Text>
        </ListItem>
        {login && d.enabled && address === d.address && (
          <View className='p-4 gap-2'>
            <Text>{t("diskovarr.sign_in", { name: d.user?.Name })}</Text>
            <Text className='text-neutral-400'>{t("diskovarr.confirm")}</Text>
            {address.startsWith("http:") && (
              <Text className='text-orange-300'>{t("diskovarr.http")}</Text>
            )}
            <TextInput
              className='bg-neutral-800 rounded-xl p-3 text-white'
              secureTextEntry
              autoCapitalize='none'
              autoCorrect={false}
              value={password}
              onChangeText={setPassword}
              placeholder={t("diskovarr.password")}
              placeholderTextColor='#999'
              onSubmitEditing={test}
              editable={!busy}
            />
          </View>
        )}
      </ListGroup>
      <Pressable
        accessibilityRole='button'
        disabled={busy || !d.enabled}
        onPress={test}
        className='mt-3 mb-6 bg-purple-600 rounded-xl items-center p-4'
      >
        {busy ? (
          <ActivityIndicator color='white' />
        ) : (
          <Text className='font-semibold'>{t("diskovarr.test")}</Text>
        )}
      </Pressable>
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
