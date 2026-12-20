import type React from "react";
import { useTranslation } from "react-i18next";
import { SettingSwitch } from "@/components/common/SettingSwitch";
import useRouter from "@/hooks/useAppRouter";
import { isHeroCarouselAvailable } from "@/modules";
import { useSettings } from "@/utils/atoms/settings";
import { ListGroup } from "../list/ListGroup";
import { ListItem } from "../list/ListItem";

export const AppearanceSettings: React.FC = () => {
  const router = useRouter();
  const { settings, updateSettings, pluginSettings } = useSettings();
  const { t } = useTranslation();

  if (!settings) return null;

  return (
    <>
      <ListGroup className='mb-5' title={t("preferences.home")}>
        {/* The switch tracks the native view rather than a platform: it is
            the only way back once the carousel's own menu turns it off, so it
            has to be offered wherever the carousel can render. */}
        {isHeroCarouselAvailable() && (
          <ListItem
            icon='albums-outline'
            title={t("preferences.hero")}
            subtitle={t("preferences.hero_hint")}
            disabled={pluginSettings?.showHeroCarousel?.locked}
          >
            <SettingSwitch
              value={settings.showHeroCarousel}
              disabled={pluginSettings?.showHeroCarousel?.locked}
              onValueChange={(value) =>
                updateSettings({ showHeroCarousel: value })
              }
            />
          </ListItem>
        )}
        <ListItem
          icon='git-merge-outline'
          disabledByAdmin={
            pluginSettings?.mergeNextUpAndContinueWatching?.locked
          }
          title={t("preferences.merge")}
          subtitle={t("preferences.merge_hint")}
        >
          <SettingSwitch
            disabled={pluginSettings?.mergeNextUpAndContinueWatching?.locked}
            value={settings.mergeNextUpAndContinueWatching}
            onValueChange={(value) =>
              updateSettings({ mergeNextUpAndContinueWatching: value })
            }
          />
        </ListItem>
        <ListItem
          icon='calendar-outline'
          disabledByAdmin={pluginSettings?.showUpcomingOnHome?.locked}
          title={t("preferences.upcoming")}
          subtitle={t("preferences.upcoming_hint")}
        >
          <SettingSwitch
            disabled={pluginSettings?.showUpcomingOnHome?.locked}
            value={settings.showUpcomingOnHome}
            onValueChange={(value) =>
              updateSettings({ showUpcomingOnHome: value })
            }
          />
        </ListItem>
        <ListItem
          icon='image-outline'
          disabledByAdmin={pluginSettings?.useEpisodeImagesForNextUp?.locked}
          title={t("preferences.thumbnails")}
          subtitle={t("preferences.thumbnails_hint")}
        >
          <SettingSwitch
            disabled={pluginSettings?.useEpisodeImagesForNextUp?.locked}
            value={settings.useEpisodeImagesForNextUp}
            onValueChange={(value) =>
              updateSettings({ useEpisodeImagesForNextUp: value })
            }
          />
        </ListItem>
      </ListGroup>
      <ListGroup title={t("preferences.library")}>
        <ListItem
          icon='library-outline'
          disabledByAdmin={pluginSettings?.hiddenLibraries?.locked}
          onPress={() =>
            router.push("/settings/appearance/hide-libraries/page")
          }
          title={t("home.settings.other.hide_libraries")}
          subtitle={t("home.settings.other.select_libraries_you_want_to_hide")}
          showArrow
        />
      </ListGroup>
    </>
  );
};
