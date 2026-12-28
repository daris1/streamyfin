import * as SecureStore from "expo-secure-store";
import { atom, useAtom } from "jotai";
import { useEffect, useState } from "react";
import { Platform } from "react-native";
import { useSettings } from "@/utils/atoms/settings";
import { OpenSubtitlesApi, type OpenSubtitlesAccount, type OpenSubtitlesLanguage } from "@/utils/opensubtitles/api";

const storageKey = "opensubtitles.apiKey";
const revisionAtom = atom(0);
// Share the authenticated client between sheets for the current app session.
const clientAtom = atom<{ revision: number; client: OpenSubtitlesApi } | null>(null);

type Credential = { key: string; language: OpenSubtitlesLanguage; account?: OpenSubtitlesAccount };

function readCredential(value: string | null): Credential | null {
  if (!value) return null;
  // Older versions saved just the key in this SecureStore entry.
  if (!value.startsWith("{")) return { key: value, language: "en" };
  const { key, language, account } = JSON.parse(value);
  if (typeof key !== "string") throw new Error("Invalid OpenSubtitles key");
  if (account && (typeof account.username !== "string" || typeof account.password !== "string"))
    throw new Error("Invalid OpenSubtitles account");
  return { key, account, language: language === "de" ? "de" : "en" };
}

export function useOpenSubtitlesKey() {
  const { settings, pluginSettings, updateSettings } = useSettings();
  const locked = !!pluginSettings?.openSubtitlesApiKey?.locked;
  const [revision, refresh] = useAtom(revisionAtom);
  const [cached, setClient] = useAtom(clientAtom);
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

  useEffect(() => {
    if (!managed && stored?.account && cached?.revision !== revision && !failed) {
      setClient({ revision, client: new OpenSubtitlesApi(stored.key, undefined, stored.account) });
    }
  }, [managed, stored, cached, revision, failed, setClient]);

  async function verifyAndSave(
    candidate: string,
    language: OpenSubtitlesLanguage,
    account?: OpenSubtitlesAccount,
  ) {
    if (managed) return;
    const client = new OpenSubtitlesApi(candidate, undefined, account);
    await client.verify(language);
    if (account) await client.login();
    const credential = { key: candidate, language, account };
    await SecureStore.setItemAsync(storageKey, JSON.stringify(credential), {
      keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
    });
    setClient({ revision: revision + 1, client });
    setStored(credential);
    refresh((value) => value + 1);
    updateSettings({ openSubtitlesApiKey: undefined });
  }

  return {
    key: key?.trim(),
    account: managed || failed ? undefined : stored?.account,
    client: !managed && !failed && cached?.revision === revision ? cached.client : undefined,
    language: stored?.language ?? "en",
    locked,
    pending: !managed && stored === undefined && !failed,
    failed: !managed && failed,
    verifyAndSave,
  };
}
