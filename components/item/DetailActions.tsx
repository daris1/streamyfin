import type { BaseItemDto } from "@jellyfin/sdk/lib/generated-client/models";
import { useTranslation } from "react-i18next";
import { View } from "react-native";
import { AddToFavorites } from "@/components/AddToFavorites";
import {
  SingleItemDownloadedIcon,
  SingleItemDownloadIcon,
} from "@/components/common/DownloadIcons";
import { DownloadItems, DownloadSingleItem } from "@/components/DownloadItem";
import { PlayedStatus } from "@/components/PlayedStatus";

interface Props {
  item: BaseItemDto;
  download?: BaseItemDto | BaseItemDto[] | null;
  version?: BaseItemDto | null;
  pending?: boolean;
}

export function DetailActions({ item, download, version, pending }: Props) {
  const { t } = useTranslation();
  const label = t("item_card.actions.download");
  return (
    <View
      className='flex-row w-full self-center my-3'
      style={{ maxWidth: 512 }}
    >
      {download && (
        <View className='flex-1'>
          {Array.isArray(download) ? (
            <DownloadItems
              size='large'
              label={label}
              title={t("item_card.download.download_series")}
              items={download}
              MissingDownloadIconComponent={SingleItemDownloadIcon}
              DownloadedIconComponent={SingleItemDownloadedIcon}
            />
          ) : (
            <DownloadSingleItem item={download} size='large' label={label} />
          )}
        </View>
      )}
      <AddToFavorites
        className='flex-1'
        item={item}
        label={t("item_card.actions.favorite")}
      />
      <PlayedStatus
        className='flex-1'
        items={[version ?? item]}
        size='large'
        label={t("item_card.actions.watched")}
        pointerEvents={pending ? "none" : "auto"}
      />
    </View>
  );
}
