import { useTranslation } from "react-i18next";
import { ListGroup } from "@/components/list/ListGroup";
import { ListItem } from "@/components/list/ListItem";
import { QuickConnect } from "@/components/settings/QuickConnect";
import { SettingsPage } from "@/components/settings/SettingsPage";
import useRouter from "@/hooks/useAppRouter";
export default function Pairing() {
  const { t } = useTranslation();
  const router = useRouter();
  return (
    <SettingsPage>
      <QuickConnect className='mb-4' />
      <ListGroup>
        <ListItem
          icon='tv-outline'
          showArrow
          title={t("preferences.tv")}
          subtitle={t("preferences.tv_hint")}
          onPress={() => router.push("/(auth)/(tabs)/(more)/companion-login")}
        />
      </ListGroup>
    </SettingsPage>
  );
}
