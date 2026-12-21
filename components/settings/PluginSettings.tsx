import { useTranslation } from "react-i18next";
import { SettingSwitch } from "@/components/common/SettingSwitch";
import useRouter from "@/hooks/useAppRouter";
import { useSettings } from "@/utils/atoms/settings";
import { ListGroup } from "../list/ListGroup";
import { ListItem } from "../list/ListItem";

export const PluginSettings = () => {
  const { settings, updateSettings, pluginSettings } = useSettings();

  const router = useRouter();

  const { t } = useTranslation();

  if (!settings) return null;

  return (
    <>
      <ListGroup className='mb-5' title={t("preferences.integrations")}>
        <ListItem
          onPress={() => router.push("/settings/plugins/diskovarr/page")}
          title='Diskovarr'
          icon='sparkles-outline'
          showArrow
        />
        <ListItem
          onPress={() => router.push("/settings/plugins/tmdb/page")}
          title='TMDB'
          icon='videocam-outline'
          showArrow
        />
        <ListItem
          onPress={() => router.push("/settings/plugins/seerr/page")}
          title='Seerr'
          icon='film-outline'
          subtitle={t("preferences.seerr")}
          showArrow
        />
        <ListItem
          onPress={() => router.push("/settings/plugins/streamystats/page")}
          title='Streamystats'
          icon='stats-chart-outline'
          subtitle={t("preferences.stats")}
          showArrow
        />
        <ListItem
          onPress={() => router.push("/settings/plugins/marlin-search/page")}
          title='Marlin Search'
          icon='search-outline'
          subtitle={t("preferences.marlin")}
          showArrow
        />
        <ListItem
          onPress={() => router.push("/settings/plugins/kefinTweaks/page")}
          title='KefinTweaks'
          icon='options-outline'
          subtitle={t("preferences.kefin")}
          showArrow
        />
      </ListGroup>
      <ListGroup title={t("preferences.metadata")}>
        <ListItem
          icon='trophy-outline'
          disabledByAdmin={pluginSettings?.wikidataAwardsEnabled?.locked}
          title={t("home.settings.plugins.wikidata_awards")}
          subtitle={t("home.settings.plugins.wikidata_awards_hint")}
        >
          <SettingSwitch
            disabled={pluginSettings?.wikidataAwardsEnabled?.locked}
            value={settings.wikidataAwardsEnabled}
            onValueChange={(value) =>
              updateSettings({ wikidataAwardsEnabled: value })
            }
          />
        </ListItem>
      </ListGroup>
    </>
  );
};
