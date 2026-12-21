import { useState } from "react";
import { useTranslation } from "react-i18next";
import { ActivityIndicator, TextInput, View } from "react-native";
import { toast } from "sonner-native";
import { Text } from "@/components/common/Text";
import { ListGroup } from "@/components/list/ListGroup";
import { ListItem } from "@/components/list/ListItem";
import { SettingsPage } from "@/components/settings/SettingsPage";
import { useTmdb } from "@/hooks/useTmdb";
import { checkKey, InvalidTmdbKey, TmdbStorageError } from "@/utils/tmdb/client";

export default function TmdbPage() {
  const { t } = useTranslation();
  const tmdb = useTmdb();
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const candidate = input.trim();

  async function submit(remove = false) {
    if (busy) return;
    setBusy(true);
    try {
      if (remove) {
        await tmdb.update(null);
        toast.success(t("tmdb.removed"));
      } else {
        await checkKey(candidate || undefined);
        if (candidate) await tmdb.update(candidate);
        else if (tmdb.invalid) await tmdb.reload();
        toast.success(t(candidate ? "tmdb.saved" : "tmdb.connected"));
      }
      setInput("");
    } catch (error) {
      if (error instanceof InvalidTmdbKey) {
        if (!candidate) tmdb.markInvalid();
        toast.error(t("tmdb.invalid"));
      } else {
        toast.error(t(error instanceof TmdbStorageError ? "tmdb.storage" : "tmdb.failed"));
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <SettingsPage>
      <ListGroup title={t("preferences.connection")}>
        <View className='p-4 gap-3'>
          <Text>{t("tmdb.key")}</Text>
          <TextInput
            accessibilityLabel={t("tmdb.key")}
            className='bg-neutral-800 rounded-xl p-3 text-white'
            secureTextEntry
            autoComplete='off'
            autoCorrect={false}
            autoCapitalize='none'
            editable={!busy && !tmdb.pending}
            placeholder={t(tmdb.configured ? "tmdb.replace" : "tmdb.key")}
            placeholderTextColor='#999'
            value={input}
            onChangeText={setInput}
          />
          <Text className='text-neutral-400'>{t("tmdb.hint")}</Text>
          {tmdb.invalid && <Text className='text-red-400'>{t("tmdb.invalid")}</Text>}
          {tmdb.storageError && <Text>{t("tmdb.storage")}</Text>}
        </View>
        <ListItem
          title={t(candidate ? "tmdb.save" : "tmdb.test")}
          disabled={busy || tmdb.pending || (!candidate && !tmdb.configured)}
          onPress={() => submit()}
        >
          {(busy || tmdb.pending) && <ActivityIndicator />}
        </ListItem>
        {tmdb.configured && (
          <ListItem
            title={t("tmdb.remove")}
            textColor='red'
            disabled={busy}
            onPress={() => submit(true)}
          />
        )}
      </ListGroup>
    </SettingsPage>
  );
}
