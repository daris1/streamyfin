import * as SecureStore from "expo-secure-store";
import { atom, useAtom } from "jotai";
import { useEffect, useState } from "react";
import { Platform } from "react-native";
import { useSettings } from "@/utils/atoms/settings";
import { OpenSubtitlesApi, type OpenSubtitlesLanguage } from "@/utils/opensubtitles/api";

const storageKey = "opensubtitles.apiKey";
const revisionAtom = atom(0);

type Credential = { key: string; language: OpenSubtitlesLanguage };

function readCredential(value: string | null): Credential | null {
  if (!value) return null;
  // Older versions saved just the key in this SecureStore entry.
  if (!value.startsWith("{")) return { key: value, language: "en" };
  const { key, language } = JSON.parse(value);
  if (typeof key !== "string") throw new Error("Invalid OpenSubtitles key");
  return { key, language: language === "de" ? "de" : "en" };
}

export function useOpenSubtitlesKey() {
  const { settings, pluginSettings, updateSettings } = useSettings();
  const locked = !!pluginSettings?.openSubtitlesApiKey?.locked;
  const [revision, refresh] = useAtom(revisionAtom);
  const [stored, setStored] = useState<Credential | null>();
  const [failed, setFailed] = useState(false);
  const managed = locked || Platform.isTV;
  useEffect(() => {
    if (managed) return;
    let active = true;
    setFailed(false);
    SecureStore.getItemAsync(storageKey).then(readCredential).then(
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
      : stored?.key ?? settings.openSubtitlesApiKey;

  async function verifyAndSave(
    candidate: string,
    language: OpenSubtitlesLanguage,
  ) {
    if (managed) return;
    await new OpenSubtitlesApi(candidate).verify(language);
    const credential = { key: candidate, language };
    await SecureStore.setItemAsync(storageKey, JSON.stringify(credential), {
      keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
    });
    setStored(credential);
    refresh((value) => value + 1);
    updateSettings({ openSubtitlesApiKey: undefined });
  }

  return {
    key: key?.trim(),
    language: stored?.language ?? "en",
    locked,
    pending: !managed && stored === undefined && !failed,
    failed: !managed && failed,
    verifyAndSave,
  };
}
