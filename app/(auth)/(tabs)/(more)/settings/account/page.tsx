import { useTranslation } from "react-i18next";
import { ListGroup } from "@/components/list/ListGroup";
import { ListItem } from "@/components/list/ListItem";
import { SettingsPage } from "@/components/settings/SettingsPage";
import { UserInfo } from "@/components/settings/UserInfo";
import { useJellyfin } from "@/providers/JellyfinProvider";
export default function Account() {
  const { t } = useTranslation();
  const { logout } = useJellyfin();
  return (
    <SettingsPage>
      <UserInfo className='mb-5' />
      <ListGroup>
        <ListItem
          title={t("home.settings.log_out_button")}
          textColor='red'
          onPress={() => logout()}
        />
      </ListGroup>
    </SettingsPage>
  );
}
