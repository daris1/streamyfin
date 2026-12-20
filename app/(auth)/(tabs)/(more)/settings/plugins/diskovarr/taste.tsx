import { Ionicons } from "@expo/vector-icons";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Stack } from "expo-router";
import { useTranslation } from "react-i18next";
import { ActivityIndicator, Pressable, View } from "react-native";
import { toast } from "sonner-native";
import { Text } from "@/components/common/Text";
import { Connect } from "@/components/diskovarr/Feed";
import { SettingsPage } from "@/components/settings/SettingsPage";
import { useDiskovarr, useTaste } from "@/hooks/useDiskovarr";
import { changeTaste, type Taste, windowMs } from "@/utils/diskovarr/model";

export default function TastePage() {
  const d = useDiskovarr();
  const { t } = useTranslation();
  const taste = useTaste(d);
  const genres = useQuery({
    queryKey: [...d.feed, "genres"],
    queryFn: d.client.genres,
    enabled: d.ready,
    retry: false,
    networkMode: "always",
    staleTime: windowMs,
  });
  const save = useMutation({
    scope: { id: JSON.stringify(d.feed) },
    networkMode: "always",
    mutationFn: async (entries: Taste[]) => {
      // PUT replaces the complete quiz. Keep changes made outside the genre editor.
      const current = await d.client.taste();
      const merged = [
        ...current.filter((e) => e.kind !== "genre"),
        ...entries.filter((e) => e.kind === "genre"),
      ];
      await d.client.save(merged);
      return merged;
    },
    onSuccess: (entries) => {
      d.qc.setQueryData([...d.feed, "taste"], entries);
      void d.qc.invalidateQueries({ queryKey: d.poolOptions.queryKey });
    },
    onError: () => toast.error(t("diskovarr.save_failed")),
  });
  const entries = save.isPending ? save.variables : taste.data;
  if (d.session.isLoading || taste.isLoading || genres.isLoading)
    return <ActivityIndicator />;
  if (!d.ready || !entries || !genres.data) return <Connect />;
  const choices = [
    ...new Set([
      ...genres.data,
      ...entries.filter((e) => e.kind === "genre").map((e) => e.entity_name),
    ]),
  ];
  return (
    <SettingsPage>
      <Stack.Screen
        options={{
          headerRight: () => (
            <Pressable
              accessibilityRole='button'
              hitSlop={10}
              onPress={() => save.mutate(changeTaste(entries))}
            >
              <Text className='text-purple-400'>{t("diskovarr.reset")}</Text>
            </Pressable>
          ),
        }}
      />
      {(["love", "avoid"] as const).map((sentiment) => {
        const selected = entries
          .filter((e) => e.kind === "genre" && e.sentiment === sentiment)
          .map((e) => e.entity_name);
        const love = sentiment === "love";
        return (
          <View
            key={sentiment}
            className='pb-7 mb-6 border-b border-neutral-800'
          >
            <View className='flex-row items-center gap-2'>
              <Ionicons
                name={love ? "heart-outline" : "eye-off-outline"}
                color={love ? "#c4a0ff" : "#ea9494"}
                size={21}
              />
              <Text className='text-lg font-semibold flex-1'>
                {love ? t("diskovarr.preferred") : t("diskovarr.excluded")}
              </Text>
              <Text className='text-neutral-400'>
                {t("diskovarr.selected", { count: selected.length })}
              </Text>
            </View>
            <Text className='text-neutral-400 my-4'>
              {love ? t("diskovarr.love") : t("diskovarr.avoid")}
            </Text>
            <View className='flex-row flex-wrap gap-2'>
              {choices.map((name) => {
                const active = selected.includes(name);
                return (
                  <Pressable
                    key={name}
                    accessibilityRole='checkbox'
                    accessibilityState={{ checked: active }}
                    onPress={() =>
                      save.mutate(changeTaste(entries, name, sentiment))
                    }
                    style={{
                      backgroundColor: active
                        ? love
                          ? "#37284e"
                          : "#432327"
                        : "#202024",
                    }}
                    className='rounded-xl px-3 py-3'
                  >
                    <Text
                      style={{
                        color: active ? (love ? "#dbc1ff" : "#f6adad") : "#bbb",
                      }}
                    >
                      {active ? (love ? "✓ " : "× ") : ""}
                      {name}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        );
      })}
      <Text className='text-center text-neutral-400'>
        {save.isPending
          ? t("diskovarr.saving")
          : save.isError
            ? t("diskovarr.save_failed")
            : t("diskovarr.auto")}
      </Text>
    </SettingsPage>
  );
}
