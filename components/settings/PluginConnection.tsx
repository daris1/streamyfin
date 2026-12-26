import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";
import { Button } from "../Button";
import { Input } from "../common/Input";
import { Text } from "../common/Text";
import { ListGroup } from "../list/ListGroup";
import { ListItem } from "../list/ListItem";

interface Props {
  local: string;
  tailscale: string;
  setLocal: (value: string) => void;
  setTailscale: (value: string) => void;
  busy: boolean;
  checking?: boolean;
  connected: boolean;
  disabled?: boolean;
  locked?: boolean;
  onConnect: () => void;
  onAccount?: () => void;
  children?: ReactNode;
}

export function PluginConnection({
  local,
  tailscale,
  setLocal,
  setTailscale,
  busy,
  checking,
  connected,
  disabled,
  locked,
  onConnect,
  onAccount,
  children,
}: Props) {
  const { t } = useTranslation();
  return (
    <View className='mb-6'>
      <ListGroup title={t("preferences.connection")}>
        <View className='p-4 gap-3'>
          {(["local", "tailscale"] as const).map((mode) => {
            const label = t(`plugin_connection.${mode}`);
            return (
              <View key={mode} className='gap-2'>
                <Text className='text-sm font-medium'>{label}</Text>
                <Input
                  className='bg-neutral-800 rounded-xl p-3 text-white'
                  accessibilityLabel={label}
                  autoCorrect={false}
                  autoCapitalize='none'
                  keyboardType='url'
                  placeholder={
                    mode === "local"
                      ? "http://192.168.1.10"
                      : "https://server.ts.net"
                  }
                  editable={!locked && !busy}
                  value={mode === "local" ? local : tailscale}
                  onChangeText={mode === "local" ? setLocal : setTailscale}
                />
              </View>
            );
          })}
          {locked && (
            <Text className='text-xs text-neutral-400'>
              {t("home.settings.disabled_by_admin")}
            </Text>
          )}
          {children}
        </View>
        <ListItem
          title={t("plugin_connection.status")}
          onPress={onAccount}
          disabled={busy}
        >
          <Text
            className={
              connected && !checking ? "text-green-400" : "text-neutral-400"
            }
          >
            {checking
              ? t("plugin_connection.checking")
              : connected
                ? t("plugin_connection.connected")
                : t("plugin_connection.offline")}
          </Text>
        </ListItem>
      </ListGroup>
      <Button
        loading={busy}
        disabled={busy || disabled}
        color='purple'
        className='h-12 mt-3'
        onPress={onConnect}
      >
        {t("plugin_connection.save")}
      </Button>
    </View>
  );
}
