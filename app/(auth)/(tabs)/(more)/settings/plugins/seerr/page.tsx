import { SeerrSettings } from "@/components/settings/Seerr";
import { SettingsPage } from "@/components/settings/SettingsPage";
import { useDismissKeyboardOnLeave } from "@/hooks/useDismissKeyboardOnLeave";

export default function SeerrPluginPage() {
  useDismissKeyboardOnLeave();

  return (
    <SettingsPage>
      <SeerrSettings />
    </SettingsPage>
  );
}
