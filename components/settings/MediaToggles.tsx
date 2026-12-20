import type React from "react";
import { useTranslation } from "react-i18next";
import type { ViewProps } from "react-native";
import { Stepper } from "@/components/inputs/Stepper";
import useRouter from "@/hooks/useAppRouter";
import { useSettings } from "@/utils/atoms/settings";
import { ListGroup } from "../list/ListGroup";
import { ListItem } from "../list/ListItem";

interface Props extends ViewProps {}

export const MediaToggles: React.FC<Props> = ({ ...props }) => {
  const { t } = useTranslation();

  const { settings, updateSettings, pluginSettings } = useSettings();

  const router = useRouter();
  if (!settings) return null;
  return (
    <ListGroup {...props} title={t("preferences.controls")}>
      <ListItem
        title={t("home.settings.media_controls.forward_skip_length")}
        disabled={pluginSettings?.forwardSkipTime?.locked}
      >
        <Stepper
          value={settings.forwardSkipTime}
          disabled={pluginSettings?.forwardSkipTime?.locked}
          step={5}
          appendValue={t("home.settings.media_controls.seconds_unit")}
          min={0}
          max={60}
          onUpdate={(forwardSkipTime) => updateSettings({ forwardSkipTime })}
        />
      </ListItem>

      <ListItem
        title={t("home.settings.media_controls.rewind_length")}
        disabled={pluginSettings?.rewindSkipTime?.locked}
      >
        <Stepper
          value={settings.rewindSkipTime}
          disabled={pluginSettings?.rewindSkipTime?.locked}
          step={5}
          appendValue={t("home.settings.media_controls.seconds_unit")}
          min={0}
          max={60}
          onUpdate={(rewindSkipTime) => updateSettings({ rewindSkipTime })}
        />
      </ListItem>
      <ListItem
        showArrow
        icon='hand-left-outline'
        title={t("home.settings.gesture_controls.gesture_controls_title")}
        onPress={() => router.push("/settings/gestures/page")}
      />
      <ListItem
        showArrow
        icon='play-skip-forward-outline'
        title={t("home.settings.other.segment_skip_settings")}
        onPress={() => router.push("/settings/segment-skip/page")}
      />
    </ListGroup>
  );
};
