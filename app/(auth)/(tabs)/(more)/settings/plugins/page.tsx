import { useCallback } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner-native";
import { ListGroup } from "@/components/list/ListGroup";
import { ListItem } from "@/components/list/ListItem";
import { PluginSettings } from "@/components/settings/PluginSettings";
import { SettingsPage } from "@/components/settings/SettingsPage";
import { useSettings } from "@/utils/atoms/settings";

export default function PluginsPage() {
  const { t } = useTranslation();
  const { refreshStreamyfinPluginSettings } = useSettings();

  const handleRefreshFromServer = useCallback(async () => {
    // Returns undefined when the API call fails (handled internally).
    const refreshed = await refreshStreamyfinPluginSettings();
    if (refreshed) {
      toast.success(t("home.settings.plugins.streamystats.toasts.refreshed"));
    } else {
      toast.error(
        t("home.settings.plugins.streamystats.toasts.refresh_failed"),
      );
    }
  }, [refreshStreamyfinPluginSettings, t]);

  return (
    <SettingsPage>
      <PluginSettings />
      <ListGroup className='mt-5'>
        <ListItem
          icon='refresh-outline'
          onPress={handleRefreshFromServer}
          title={t("home.settings.plugins.streamystats.refresh_from_server")}
        />
      </ListGroup>
    </SettingsPage>
  );
}
