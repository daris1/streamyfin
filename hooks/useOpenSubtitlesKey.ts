import * as SecureStore from "expo-secure-store";
import { atom, useAtom } from "jotai";
import { useEffect, useState } from "react";
import { Platform } from "react-native";
import { useSettings } from "@/utils/atoms/settings";
import { OpenSubtitlesApi } from "@/utils/opensubtitles/api";

const storageKey = "opensubtitles.apiKey";
const revisionAtom = atom(0);

export function useOpenSubtitlesKey() {
  const { settings, pluginSettings, updateSettings } = useSettings();
  const locked = !!pluginSettings?.openSubtitlesApiKey?.locked;
  const [revision, refresh] = useAtom(revisionAtom);
  const [stored, setStored] = useState<string | null>();
  const [failed, setFailed] = useState(false);
  const managed = locked || Platform.isTV;
  useEffect(() => {
    if (managed) return;
    let active = true;
    setFailed(false);
    SecureStore.getItemAsync(storageKey).then(
      (value) => {
        if (active) setStored(value);
      },
      () => {
        if (active) setFailed(true);
      },
    );
    return () => {
      active = false;
    };
  }, [managed, revision]);

  // A locked server value always wins. Keep legacy keys usable until verified.
  const key = managed
    ? settings.openSubtitlesApiKey
    : stored === undefined || failed
      ? undefined
      : stored ?? settings.openSubtitlesApiKey;

  async function verifyAndSave(candidate: string) {
    if (managed) return;
    await new OpenSubtitlesApi(candidate).verify();
    await SecureStore.setItemAsync(storageKey, candidate, {
      keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
    });
    setStored(candidate);
    refresh((value) => value + 1);
    updateSettings({ openSubtitlesApiKey: undefined });
  }

  return {
    key: key?.trim(),
    locked,
    pending: !managed && stored === undefined && !failed,
    failed: !managed && failed,
    verifyAndSave,
  };
}
