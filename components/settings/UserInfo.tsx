import { useAtom } from "jotai";
import { useTranslation } from "react-i18next";
import { View, type ViewProps } from "react-native";
import { Image } from "@/components/common/ServerImage";
import { apiAtom, userAtom } from "@/providers/JellyfinProvider";
import { useNetworkStatus } from "@/providers/NetworkStatusProvider";
import { getUserImageUrl } from "@/utils/jellyfin/image/getUserImageUrl";
import { ListGroup } from "../list/ListGroup";
import { ListItem } from "../list/ListItem";

interface Props extends ViewProps {}

export const UserInfo: React.FC<Props> = ({ ...props }) => {
  const [api] = useAtom(apiAtom);
  const [user] = useAtom(userAtom);
  const { t } = useTranslation();

  const { active } = useNetworkStatus();
  const image =
    api && user?.Id
      ? getUserImageUrl({
          serverAddress: api.basePath,
          userId: user.Id,
          primaryImageTag: user.PrimaryImageTag,
        })
      : null;
  return (
    <View {...props}>
      {image && (
        <Image
          source={{ uri: image }}
          style={{
            width: 80,
            height: 80,
            borderRadius: 40,
            alignSelf: "center",
            marginBottom: 16,
          }}
        />
      )}
      <ListGroup title={t("home.settings.user_info.user_info_title")}>
        <ListItem
          title={t("home.settings.user_info.user")}
          icon='person-circle-outline'
          value={user?.Name}
        />
        <ListItem
          title={t("home.settings.user_info.server")}
          value={api?.basePath}
        />
        <ListItem
          title={t("home.settings.user_info.token")}
          value={api?.accessToken ? "••••••••" : undefined}
        />
        <ListItem
          icon='wifi-outline'
          title={t("preferences.connection")}
          value={t(
            active === "local" ? "preferences.local" : "preferences.tailscale",
          )}
        />
      </ListGroup>
    </View>
  );
};
