import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { Platform, View } from "react-native";
import { toast } from "sonner-native";
import { SettingSwitch } from "@/components/common/SettingSwitch";
import { Text } from "@/components/common/Text";
import { Colors } from "@/constants/Colors";
import { useConfirmDelete } from "@/hooks/useConfirmDelete";
import { useHaptic } from "@/hooks/useHaptic";
import { useDownload } from "@/providers/DownloadProvider";
import { useSettings } from "@/utils/atoms/settings";
import { ListGroup } from "../list/ListGroup";
import { ListItem } from "../list/ListItem";
import { QualityPicker } from "./QualityPicker";

export const StorageSettings = () => {
  const { deleteAllFiles, appSizeUsage } = useDownload();
  const { settings, updateSettings, pluginSettings } = useSettings();
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const confirmDelete = useConfirmDelete();
  const successHapticFeedback = useHaptic("success");
  const errorHapticFeedback = useHaptic("error");

  const { data: size } = useQuery({
    queryKey: ["appSize"],
    queryFn: async () => {
      const app = await appSizeUsage();

      if (!app.total) return null;
      return {
        appSize: app.appSize,
        total: app.total,
        remaining: app.remaining,
      };
    },
    // Keep the bar moving while a download is writing to disk.
    refetchInterval: 10 * 1000,
  });

  const onDeleteClicked = () => {
    confirmDelete({
      title: t("home.settings.storage.delete_all_downloaded_files_confirm"),
      message: t(
        "home.settings.storage.delete_all_downloaded_files_confirm_desc",
      ),
      onConfirm: async () => {
        try {
          await deleteAllFiles();
          successHapticFeedback();
        } catch (_e) {
          errorHapticFeedback();
          toast.error(t("home.settings.toasts.error_deleting_files"));
        } finally {
          // Reflect the freed space immediately instead of waiting for
          // the next poll.
          queryClient.invalidateQueries({ queryKey: ["appSize"] });
        }
      },
    });
  };

  const calculatePercentage = (value: number, total: number) => {
    return ((value / total) * 100).toFixed(2);
  };

  return (
    <View>
      <View className='gap-y-3 rounded-xl bg-neutral-900 p-4'>
        <View className='flex-row flex-wrap items-center justify-between'>
          <Text>{t("home.settings.storage.storage_title")}</Text>
          {size && (
            <Text className='text-neutral-500'>
              {t("home.settings.storage.size_used", {
                used: Number(size.total - size.remaining).bytesToReadable(),
                total: size.total?.bytesToReadable(),
              })}
            </Text>
          )}
        </View>
        <View className='h-3 w-full bg-gray-100/10 rounded-md overflow-hidden flex flex-row'>
          {size && (
            <View className='flex-row w-full'>
              <View
                style={{
                  width: `${(size.appSize / size.total) * 100}%`,
                  backgroundColor: Colors.primaryRGB,
                }}
              />
              <View
                style={{
                  width: `${((size.total - size.remaining - size.appSize) / size.total) * 100}%`,
                  backgroundColor: Colors.primaryLightRGB,
                }}
              />
            </View>
          )}
        </View>
        <View className='flex-row flex-wrap gap-2'>
          {size && (
            <View className='flex-row flex-wrap gap-2'>
              <View className='flex flex-row items-center'>
                <View
                  style={{ backgroundColor: Colors.primary }}
                  className='w-3 h-3 rounded-full mr-1'
                />
                <Text className='text-white text-xs'>
                  {t("home.settings.storage.app_usage", {
                    usedSpace: calculatePercentage(size.appSize, size.total),
                  })}
                </Text>
              </View>
              <View className='flex flex-row items-center'>
                <View
                  style={{ backgroundColor: Colors.primaryLightRGB }}
                  className='w-3 h-3 rounded-full mr-1'
                />
                <Text className='text-white text-xs'>
                  {t("home.settings.storage.device_usage", {
                    availableSpace: calculatePercentage(
                      size.total - size.remaining - size.appSize,
                      size.total,
                    ),
                  })}
                </Text>
              </View>
            </View>
          )}
        </View>
        {size && (
          <Text>
            {t("preferences.downloads", {
              size: Number(size.appSize).bytesToReadable(),
            })}
          </Text>
        )}
      </View>
      <ListGroup className='mt-4'>
        <ListItem
          title={t("preferences.quality")}
          icon='download-outline'
          disabledByAdmin={pluginSettings?.downloadBitrate?.locked}
        >
          <QualityPicker
            download
            value={settings.downloadBitrate}
            onChange={(downloadBitrate) => updateSettings({ downloadBitrate })}
          />
        </ListItem>
        {Platform.OS === "ios" && !Platform.isTV && (
          <ListItem
            title={t("home.settings.appearance.download_live_activity")}
            subtitle={t("home.settings.appearance.download_live_activity_hint")}
          >
            <SettingSwitch
              disabled={pluginSettings?.showDownloadLiveActivity?.locked}
              value={settings.showDownloadLiveActivity}
              onValueChange={(value) =>
                updateSettings({ showDownloadLiveActivity: value })
              }
            />
          </ListItem>
        )}
      </ListGroup>
      {!Platform.isTV && (
        <ListGroup className='mt-4'>
          <ListItem
            textColor='red'
            onPress={onDeleteClicked}
            title={t("home.settings.storage.delete_all_downloaded_files")}
          />
        </ListGroup>
      )}
    </View>
  );
};
