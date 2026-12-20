import { useTranslation } from "react-i18next";
import { Platform } from "react-native";
import { Text } from "@/components/common/Text";
import { ListGroup } from "@/components/list/ListGroup";
import { ListItem } from "@/components/list/ListItem";
import { SettingsPage } from "@/components/settings/SettingsPage";
import useRouter from "@/hooks/useAppRouter";
import { useNetworkStatus } from "@/providers/NetworkStatusProvider";
import { getVersionInfo } from "@/utils/version";

const SettingsTV = Platform.isTV ? require("./settings.tv").default : null;
export default function Settings() {
  return SettingsTV ? <SettingsTV /> : <SettingsMobile />;
}
function SettingsMobile() {
  const { t } = useTranslation();
  const router = useRouter();
  const { active, serverConnected } = useNetworkStatus();
  const connection = t(
    active === "tailscale" ? "preferences.tailscale" : "preferences.local",
  );
  const { version } = getVersionInfo();
  return (
    <SettingsPage>
      <ListGroup className='mb-5'>
        <ListItem
          showArrow
          icon='person-circle-outline'
          title={t("home.settings.switch_user.account")}
          subtitle={
            serverConnected ? t("preferences.via", { connection }) : connection
          }
          onPress={() => router.push("/settings/account/page")}
        />
      </ListGroup>
      <ListGroup className='mb-5' title={t("preferences.general")}>
        <ListItem
          showArrow
          icon='play-circle-outline'
          title={t("home.settings.playback_controls.title")}
          onPress={() => router.push("/settings/playback-controls/page")}
        />
        <ListItem
          showArrow
          icon='chatbox-ellipses-outline'
          title={t("home.settings.audio_subtitles.title")}
          onPress={() => router.push("/settings/audio-subtitles/page")}
        />
        <ListItem
          showArrow
          icon='color-palette-outline'
          title={t("home.settings.appearance.title")}
          onPress={() => router.push("/settings/appearance/page")}
        />
        <ListItem
          showArrow
          icon='language-outline'
          title={t("preferences.language")}
          onPress={() => router.push("/settings/language/page")}
        />
      </ListGroup>
      <ListGroup className='mb-5' title={t("preferences.connection")}>
        <ListItem
          showArrow
          icon='wifi-outline'
          title={t("home.settings.network.title")}
          onPress={() => router.push("/settings/network/page")}
        />
        <ListItem
          showArrow
          icon='phone-portrait-outline'
          title={t("preferences.pairing")}
          onPress={() => router.push("/settings/pairing/page")}
        />
      </ListGroup>
      <ListGroup className='mb-5' title={t("preferences.system")}>
        <ListItem
          showArrow
          icon='save-outline'
          title={t("preferences.storage")}
          onPress={() => router.push("/settings/storage/page")}
        />
        <ListItem
          showArrow
          icon='extension-puzzle-outline'
          title={t("home.settings.plugins.plugins_title")}
          onPress={() => router.push("/settings/plugins/page")}
        />
        <ListItem
          showArrow
          icon='information-circle-outline'
          title={t("preferences.about")}
          onPress={() => router.push("/settings/about/page")}
        />
      </ListGroup>
      {version && (
        <Text className='text-center text-neutral-500 text-sm'>
          Streamyfin · {version}
        </Text>
      )}
    </SettingsPage>
  );
}
