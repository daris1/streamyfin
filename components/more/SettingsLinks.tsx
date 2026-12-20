import { useAtomValue } from "jotai";
import { useTranslation } from "react-i18next";
import { View } from "react-native";
import { ListGroup } from "@/components/list/ListGroup";
import { ListItem } from "@/components/list/ListItem";
import { CustomLinksGroup } from "@/components/more/CustomLinksGroup";
import useRouter from "@/hooks/useAppRouter";
import { userAtom } from "@/providers/JellyfinProvider";
import { useSettings } from "@/utils/atoms/settings";

export const SettingsLinks: React.FC = () => {
  const { t } = useTranslation();
  const router = useRouter();

  const { settings } = useSettings();
  const user = useAtomValue(userAtom);

  const showWatchlists =
    Boolean(settings?.streamyStatsServerUrl) && !settings?.hideWatchlistsTab;

  return (
    <>
      {settings?.showCustomMenuLinks && <CustomLinksGroup />}
      {(showWatchlists || user?.Policy?.IsAdministrator) && (
        <View className='mb-4'>
          <ListGroup>
            {showWatchlists && (
              <ListItem
                icon='list'
                title={t("watchlists.title")}
                showArrow
                onPress={() => router.push("/(auth)/(tabs)/(more)/watchlists")}
              />
            )}
            {user?.Policy?.IsAdministrator && (
              <ListItem
                icon='play-circle'
                title={t("home.sessions.title")}
                showArrow
                onPress={() => router.push("/(auth)/(tabs)/(more)/sessions")}
              />
            )}
          </ListGroup>
        </View>
      )}
    </>
  );
};
