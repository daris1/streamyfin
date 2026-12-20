import { MediaToggles } from "@/components/settings/MediaToggles";
import { PlaybackControlsSettings } from "@/components/settings/PlaybackControlsSettings";
import { RemotePlaybackQualitySettings } from "@/components/settings/RemotePlaybackQualitySettings";
import { SettingsPage } from "@/components/settings/SettingsPage";
export default function PlaybackControlsPage() {
  return (
    <SettingsPage>
      <PlaybackControlsSettings />
      <MediaToggles className='mb-5' />
      <RemotePlaybackQualitySettings />
    </SettingsPage>
  );
}
