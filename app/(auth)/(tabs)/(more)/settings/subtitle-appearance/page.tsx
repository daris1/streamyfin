import { MediaProvider } from "@/components/settings/MediaContext";
import { SettingsPage } from "@/components/settings/SettingsPage";
import { SubtitleToggles } from "@/components/settings/SubtitleToggles";
export default function Page() {
  return (
    <SettingsPage>
      <MediaProvider>
        <SubtitleToggles appearance />
      </MediaProvider>
    </SettingsPage>
  );
}
