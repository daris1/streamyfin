import * as Application from "expo-application";
import { useTranslation } from "react-i18next";
import { ListGroup } from "@/components/list/ListGroup";
import { ListItem } from "@/components/list/ListItem";
import { SettingsPage } from "@/components/settings/SettingsPage";
import { getVersionInfo } from "@/utils/version";
export default function About() {
  const { t } = useTranslation();
  const { version, build, commit } = getVersionInfo();
  return (
    <SettingsPage>
      <ListGroup>
        <ListItem
          icon='information-circle-outline'
          title={t("preferences.app")}
          value={Application.applicationName ?? "Streamyfin"}
        />
        <ListItem
          title={t("home.settings.user_info.app_version")}
          value={version}
        />
        <ListItem title={t("preferences.build")} value={build} />
        {commit && <ListItem title={t("preferences.commit")} value={commit} />}
      </ListGroup>
    </SettingsPage>
  );
}
