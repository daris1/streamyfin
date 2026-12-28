import { Ionicons } from "@expo/vector-icons";
import {
  type CultureDto,
  SubtitlePlaybackMode,
} from "@jellyfin/sdk/lib/generated-client";
import React, { useMemo } from "react";
import { useTranslation } from "react-i18next";
import {
  ActivityIndicator,
  Linking,
  Platform,
  TouchableOpacity,
  View,
  type ViewProps,
} from "react-native";
import { toast } from "sonner-native";
import { useOpenSubtitlesKey } from "@/hooks/useOpenSubtitlesKey";
import { type OpenSubtitlesLanguage, subtitleDiagnostic, subtitleErrorKey } from "@/utils/opensubtitles/api";
import { Input } from "@/components/common/Input";
import { SettingSwitch } from "@/components/common/SettingSwitch";
import { Stepper } from "@/components/inputs/Stepper";
import { SubtitlePreview } from "@/components/settings/SubtitlePreview";
import { Colors } from "@/constants/Colors";
import useRouter from "@/hooks/useAppRouter";
import { defaultValues, useSettings } from "@/utils/atoms/settings";
import { ORIGINAL_LANGUAGE } from "@/utils/jellyfin/serverVersion";
import { Text } from "../common/Text";
import { ListGroup } from "../list/ListGroup";
import { ListItem } from "../list/ListItem";
import { PlatformDropdown } from "../PlatformDropdown";
import { useMedia } from "./MediaContext";

interface Props extends ViewProps {
  appearance?: boolean;
}

type AlignX = "left" | "center" | "right";
type AlignY = "top" | "center" | "bottom";

export const SubtitleToggles: React.FC<Props> = React.memo(
  ({ appearance, ...props }) => {
    const isTv = Platform.isTV;

    const media = useMedia();
    const { pluginSettings } = useSettings();
    const { settings, updateSettings } = media;
    const cultures = media.cultures;
    const { supportsOriginalAudioLanguage, isReady } = media;
    const { t } = useTranslation();

    const subtitleModes = [
      SubtitlePlaybackMode.Default,
      SubtitlePlaybackMode.Smart,
      SubtitlePlaybackMode.OnlyForced,
      SubtitlePlaybackMode.Always,
      SubtitlePlaybackMode.None,
    ];

    const subtitleModeKeys: Record<string, string> = {
      [SubtitlePlaybackMode.Default]: "home.settings.subtitles.modes.Default",
      [SubtitlePlaybackMode.Smart]: "home.settings.subtitles.modes.Smart",
      [SubtitlePlaybackMode.OnlyForced]:
        "home.settings.subtitles.modes.OnlyForced",
      [SubtitlePlaybackMode.Always]: "home.settings.subtitles.modes.Always",
      [SubtitlePlaybackMode.None]: "home.settings.subtitles.modes.None",
    };

    const buildLanguageOptions = (
      noneLabel: string,
      selectedCulture: CultureDto | null | undefined,
      locked: boolean,
      labelFor: (culture: CultureDto) => string,
      select: (culture: CultureDto | null) => void,
      extra: CultureDto[] = [],
    ) => {
      const selectedLanguage = selectedCulture?.ThreeLetterISOLanguageName;
      return [
        {
          options: [
            {
              type: "radio" as const,
              label: noneLabel,
              value: "none",
              selected: !selectedCulture,
              disabled: locked,
              onPress: () => select(null),
            },
            ...[...extra, ...(cultures ?? [])].map((culture) => ({
              type: "radio" as const,
              label: labelFor(culture),
              value:
                culture.ThreeLetterISOLanguageName ||
                culture.DisplayName ||
                "unknown",
              selected:
                selectedLanguage !== undefined &&
                culture.ThreeLetterISOLanguageName === selectedLanguage,
              disabled: locked,
              onPress: () => select(culture),
            })),
          ],
        },
      ];
    };

    const unknownLanguage = t("home.settings.subtitles.unknown_language");
    const audioLanguageOptionGroups = buildLanguageOptions(
      t("home.settings.audio.none"),
      settings?.defaultAudioLanguage,
      pluginSettings?.defaultAudioLanguage?.locked === true,
      (culture) =>
        culture.DisplayName ||
        culture.ThreeLetterISOLanguageName ||
        unknownLanguage,
      (culture) => updateSettings({ defaultAudioLanguage: culture }),
      supportsOriginalAudioLanguage
        ? [
            {
              DisplayName: t("home.settings.audio.original_language"),
              ThreeLetterISOLanguageName: ORIGINAL_LANGUAGE,
            },
          ]
        : [],
    );
    const subtitleLanguageOptionGroups = buildLanguageOptions(
      t("home.settings.subtitles.none"),
      settings?.defaultSubtitleLanguage,
      pluginSettings?.defaultSubtitleLanguage?.locked === true,
      (culture) => culture.DisplayName || unknownLanguage,
      (culture) => updateSettings({ defaultSubtitleLanguage: culture }),
    );

    const isSubtitleModeLocked = pluginSettings?.subtitleMode?.locked === true;
    const subtitleModeOptionGroups = useMemo(() => {
      const options = subtitleModes.map((mode) => ({
        type: "radio" as const,
        label: t(subtitleModeKeys[mode]) || String(mode),
        value: String(mode),
        selected: mode === settings?.subtitleMode,
        disabled: isSubtitleModeLocked,
        onPress: () => updateSettings({ subtitleMode: mode }),
      }));

      return [{ options }];
    }, [isSubtitleModeLocked, settings?.subtitleMode, t, updateSettings]);

    const fontOptions = useMemo(
      () => [
        { label: t("home.settings.subtitles.fonts.system"), value: "System" },
        {
          label: t("home.settings.subtitles.fonts.sans_serif"),
          value: "sans-serif",
        },
        { label: t("home.settings.subtitles.fonts.serif"), value: "serif" },
        {
          label: t("home.settings.subtitles.fonts.monospace"),
          value: "monospace",
        },
        {
          label: t("home.settings.subtitles.fonts.dyslexic"),
          value: "opendyslexic",
        },
      ],
      [t],
    );

    const fontOptionGroups = useMemo(() => {
      const isLocked = pluginSettings?.subtitleFont?.locked === true;
      const options = fontOptions.map((font) => ({
        type: "radio" as const,
        label: font.label,
        value: font.value,
        selected: font.value === settings?.subtitleFont,
        disabled: isLocked,
        onPress: () => updateSettings({ subtitleFont: font.value }),
      }));

      return [{ options }];
    }, [
      fontOptions,
      settings?.subtitleFont,
      pluginSettings?.subtitleFont?.locked,
      updateSettings,
    ]);

    const alignXOptionGroups = useMemo(() => {
      const isLocked = pluginSettings?.subtitleAlignX?.locked === true;
      const options = (["left", "center", "right"] as AlignX[]).map(
        (align) => ({
          type: "radio" as const,
          label: t(`home.settings.subtitles.align.${align}`),
          value: align,
          selected: align === (settings?.subtitleAlignX ?? "center"),
          disabled: isLocked,
          onPress: () => updateSettings({ subtitleAlignX: align }),
        }),
      );
      return [{ options }];
    }, [
      pluginSettings?.subtitleAlignX?.locked,
      settings?.subtitleAlignX,
      t,
      updateSettings,
    ]);

    const alignYOptionGroups = useMemo(() => {
      const isLocked = pluginSettings?.subtitleAlignY?.locked === true;
      const options = (["top", "center", "bottom"] as AlignY[]).map(
        (align) => ({
          type: "radio" as const,
          label: t(`home.settings.subtitles.align.${align}`),
          value: align,
          selected: align === (settings?.subtitleAlignY ?? "bottom"),
          disabled: isLocked,
          onPress: () => updateSettings({ subtitleAlignY: align }),
        }),
      );
      return [{ options }];
    }, [
      pluginSettings?.subtitleAlignY?.locked,
      settings?.subtitleAlignY,
      t,
      updateSettings,
    ]);

    const subtitleColors = useMemo(
      () => [
        { name: t("home.settings.subtitles.colors.white"), hex: "#FFFFFF" },
        { name: t("home.settings.subtitles.colors.yellow"), hex: "#FFFF00" },
        { name: t("home.settings.subtitles.colors.cyan"), hex: "#00FFFF" },
        { name: t("home.settings.subtitles.colors.green"), hex: "#00FF00" },
        { name: t("home.settings.subtitles.colors.magenta"), hex: "#FF00FF" },
        { name: t("home.settings.subtitles.colors.red"), hex: "#FF0000" },
      ],
      [t],
    );
    const router = useRouter();

    if (isTv) return null;
    if (!settings) return null;

    if (appearance)
      return (
        <ListGroup
          className='mb-4'
          title={t("home.settings.subtitles.subtitle_appearance_title")}
          description={
            <Text className='text-[#8E8D91] text-xs'>
              {t("home.settings.subtitles.subtitle_appearance_hint")}
            </Text>
          }
        >
          <SubtitlePreview />

          <ListItem
            title={t("home.settings.subtitles.subtitle_font")}
            disabled={pluginSettings?.subtitleFont?.locked}
          >
            <PlatformDropdown
              groups={fontOptionGroups}
              disabled={pluginSettings?.subtitleFont?.locked}
              trigger={
                <View className='flex flex-row items-center justify-between py-1.5 pl-3'>
                  <Text className='mr-1 text-[#8E8D91]'>
                    {fontOptions.find((f) => f.value === settings?.subtitleFont)
                      ?.label ?? t("home.settings.subtitles.fonts.system")}
                  </Text>
                  <Ionicons
                    name='chevron-expand-sharp'
                    size={18}
                    color='#5A5960'
                  />
                </View>
              }
              title={t("home.settings.subtitles.subtitle_font")}
            />
          </ListItem>

          <ListItem
            title={t("home.settings.subtitles.subtitle_color")}
            disabled={pluginSettings?.subtitleColor?.locked}
          >
            <View className='flex flex-row items-center space-x-2'>
              {subtitleColors.map((color) => (
                <TouchableOpacity
                  key={color.hex}
                  disabled={pluginSettings?.subtitleColor?.locked}
                  accessibilityRole='button'
                  accessibilityLabel={t(
                    "home.settings.subtitles.color_accessibility_label",
                    { color: color.name },
                  )}
                  accessibilityState={{
                    disabled: !!pluginSettings?.subtitleColor?.locked,
                    selected: settings.subtitleColor === color.hex,
                  }}
                  hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                  onPress={() => {
                    if (!pluginSettings?.subtitleColor?.locked) {
                      updateSettings({ subtitleColor: color.hex });
                    }
                  }}
                  className='w-6 h-6 rounded-full border-2'
                  style={{
                    backgroundColor: color.hex,
                    borderColor:
                      settings.subtitleColor === color.hex
                        ? "white"
                        : "transparent",
                  }}
                />
              ))}
            </View>
          </ListItem>

          <ListItem
            title={t("home.settings.subtitles.subtitle_size")}
            disabled={pluginSettings?.subtitleSize?.locked}
          >
            <Stepper
              value={settings.subtitleSize ?? 1.0}
              disabled={pluginSettings?.subtitleSize?.locked}
              step={0.1}
              min={0.1}
              max={3.0}
              onUpdate={(value) =>
                updateSettings({ subtitleSize: Math.round(value * 10) / 10 })
              }
            />
          </ListItem>

          <ListItem
            title={t("home.settings.subtitles.subtitle_margin_y")}
            disabled={pluginSettings?.subtitleMarginY?.locked}
          >
            <Stepper
              value={
                settings.subtitleMarginY ?? defaultValues.subtitleMarginY ?? 0
              }
              disabled={pluginSettings?.subtitleMarginY?.locked}
              step={5}
              min={-100}
              max={100}
              onUpdate={(value) => {
                if (!pluginSettings?.subtitleMarginY?.locked) {
                  updateSettings({ subtitleMarginY: value });
                }
              }}
            />
          </ListItem>

          <ListItem
            title={t("home.settings.subtitles.subtitle_align_x")}
            disabled={pluginSettings?.subtitleAlignX?.locked}
          >
            <PlatformDropdown
              groups={alignXOptionGroups}
              disabled={pluginSettings?.subtitleAlignX?.locked}
              trigger={
                <View className='flex flex-row items-center justify-between py-1.5 pl-3'>
                  <Text className='mr-1 text-[#8E8D91]'>
                    {t(
                      `home.settings.subtitles.align.${settings?.subtitleAlignX ?? "center"}`,
                    )}
                  </Text>
                  <Ionicons
                    name='chevron-expand-sharp'
                    size={18}
                    color='#5A5960'
                  />
                </View>
              }
              title={t("home.settings.subtitles.subtitle_align_x")}
            />
          </ListItem>

          <ListItem
            title={t("home.settings.subtitles.subtitle_align_y")}
            disabled={pluginSettings?.subtitleAlignY?.locked}
          >
            <PlatformDropdown
              groups={alignYOptionGroups}
              disabled={pluginSettings?.subtitleAlignY?.locked}
              trigger={
                <View className='flex flex-row items-center justify-between py-1.5 pl-3'>
                  <Text className='mr-1 text-[#8E8D91]'>
                    {t(
                      `home.settings.subtitles.align.${settings?.subtitleAlignY ?? "bottom"}`,
                    )}
                  </Text>
                  <Ionicons
                    name='chevron-expand-sharp'
                    size={18}
                    color='#5A5960'
                  />
                </View>
              }
              title={t("home.settings.subtitles.subtitle_align_y")}
            />
          </ListItem>

          <ListItem
            title={t("home.settings.subtitles.subtitle_background")}
            subtitle={t("home.settings.subtitles.subtitle_background_hint")}
            disabled={pluginSettings?.subtitleBackground?.locked}
          >
            <SettingSwitch
              value={settings.subtitleBackground}
              disabled={pluginSettings?.subtitleBackground?.locked}
              onValueChange={(value) =>
                updateSettings({ subtitleBackground: value })
              }
            />
          </ListItem>

          {settings.subtitleBackground && (
            <ListItem
              title={t("home.settings.subtitles.subtitle_background_opacity")}
              disabled={pluginSettings?.subtitleBackgroundOpacity?.locked}
            >
              <Stepper
                value={settings.subtitleBackgroundOpacity ?? 60}
                disabled={pluginSettings?.subtitleBackgroundOpacity?.locked}
                step={5}
                min={0}
                max={100}
                appendValue='%'
                onUpdate={(value) =>
                  updateSettings({ subtitleBackgroundOpacity: value })
                }
              />
            </ListItem>
          )}

          {settings.subtitleBackground && (
            <ListItem
              title={t("home.settings.subtitles.subtitle_background_padding")}
              disabled={pluginSettings?.subtitleBackgroundPadding?.locked}
            >
              <Stepper
                value={settings.subtitleBackgroundPadding ?? 8}
                disabled={pluginSettings?.subtitleBackgroundPadding?.locked}
                step={1}
                min={0}
                max={30}
                onUpdate={(value) =>
                  updateSettings({ subtitleBackgroundPadding: value })
                }
              />
            </ListItem>
          )}
        </ListGroup>
      );
    return (
      <View {...props}>
        <ListGroup
          className='mb-5'
          title={t("home.settings.audio.audio_title")}
        >
          <ListItem
            title={t("home.settings.audio.audio_language")}
            disabled={pluginSettings?.defaultAudioLanguage?.locked || !isReady}
          >
            <PlatformDropdown
              groups={audioLanguageOptionGroups}
              disabled={
                pluginSettings?.defaultAudioLanguage?.locked || !isReady
              }
              trigger={
                <View className='flex flex-row items-center justify-between py-1.5 pl-3'>
                  <Text className='mr-1 text-[#8E8D91]'>
                    {settings?.defaultAudioLanguage
                      ?.ThreeLetterISOLanguageName === ORIGINAL_LANGUAGE
                      ? t("home.settings.audio.original_language")
                      : settings?.defaultAudioLanguage?.DisplayName ||
                        t("home.settings.audio.none")}
                  </Text>
                  <Ionicons
                    name='chevron-expand-sharp'
                    size={18}
                    color='#5A5960'
                  />
                </View>
              }
              title={t("home.settings.audio.language")}
            />
          </ListItem>

          <ListItem
            title={t("home.settings.audio.play_default_audio_track")}
            disabled={pluginSettings?.playDefaultAudioTrack?.locked}
          >
            <SettingSwitch
              value={settings.playDefaultAudioTrack}
              disabled={pluginSettings?.playDefaultAudioTrack?.locked}
              onValueChange={(value) =>
                updateSettings({ playDefaultAudioTrack: value })
              }
            />
          </ListItem>

          <ListItem
            title={t("preferences.remember_audio")}
            disabled={pluginSettings?.rememberAudioSelections?.locked}
          >
            <SettingSwitch
              value={settings.rememberAudioSelections}
              disabled={pluginSettings?.rememberAudioSelections?.locked}
              onValueChange={(value) =>
                updateSettings({ rememberAudioSelections: value })
              }
            />
          </ListItem>
        </ListGroup>
        <ListGroup
          className='mb-5'
          title={t("home.settings.subtitles.subtitle_title")}
        >
          <ListItem
            title={t("home.settings.subtitles.subtitle_language")}
            disabled={pluginSettings?.defaultSubtitleLanguage?.locked}
          >
            <PlatformDropdown
              groups={subtitleLanguageOptionGroups}
              disabled={pluginSettings?.defaultSubtitleLanguage?.locked}
              trigger={
                <View className='flex flex-row items-center justify-between py-1.5 pl-3'>
                  <Text className='mr-1 text-[#8E8D91]'>
                    {settings?.defaultSubtitleLanguage?.DisplayName ||
                      t("home.settings.subtitles.none")}
                  </Text>
                  <Ionicons
                    name='chevron-expand-sharp'
                    size={18}
                    color='#5A5960'
                  />
                </View>
              }
              title={t("home.settings.subtitles.language")}
            />
          </ListItem>

          <ListItem
            title={t("home.settings.subtitles.subtitle_mode")}
            disabled={pluginSettings?.subtitleMode?.locked}
          >
            <PlatformDropdown
              groups={subtitleModeOptionGroups}
              disabled={isSubtitleModeLocked}
              trigger={
                <View className='flex flex-row items-center justify-between py-1.5 pl-3'>
                  <Text className='mr-1 text-[#8E8D91]'>
                    {t(
                      subtitleModeKeys[settings?.subtitleMode] ??
                        "home.settings.subtitles.modes.Default",
                    )}
                  </Text>
                  <Ionicons
                    name='chevron-expand-sharp'
                    size={18}
                    color='#5A5960'
                  />
                </View>
              }
              title={t("home.settings.subtitles.subtitle_mode")}
            />
          </ListItem>

          <ListItem
            title={t("preferences.remember_subs")}
            disabled={pluginSettings?.rememberSubtitleSelections?.locked}
          >
            <SettingSwitch
              value={settings.rememberSubtitleSelections}
              disabled={pluginSettings?.rememberSubtitleSelections?.locked}
              onValueChange={(value) =>
                updateSettings({ rememberSubtitleSelections: value })
              }
            />
          </ListItem>

          <ListItem
            title={t("home.settings.subtitles.subtitles_on_mute")}
            subtitle={t("home.settings.subtitles.subtitles_on_mute_hint")}
            disabled={pluginSettings?.subtitlesOnMute?.locked}
          >
            <SettingSwitch
              value={settings.subtitlesOnMute}
              disabled={pluginSettings?.subtitlesOnMute?.locked}
              onValueChange={(value) =>
                updateSettings({ subtitlesOnMute: value })
              }
            />
          </ListItem>
        </ListGroup>
        <ListGroup className='mb-5' title={t("preferences.customization")}>
          <ListItem
            icon='color-palette-outline'
            showArrow
            title={t("home.settings.subtitles.subtitle_appearance_title")}
            onPress={() => router.push("/settings/subtitle-appearance/page")}
          />
        </ListGroup>
        <ListGroup
          title={t("home.settings.subtitles.opensubtitles_title")}
          description={
            <Text className='text-[#8E8D91] text-xs'>
              {t("home.settings.subtitles.opensubtitles_hint")}
            </Text>
          }
        >
          <ListItem
            icon='key-outline'
            disabledByAdmin={pluginSettings?.openSubtitlesEnabled?.locked}
            title={t("home.settings.plugins.opensubtitles_enabled")}
            subtitle={t("home.settings.plugins.opensubtitles_enabled_hint")}
          >
            <SettingSwitch
              disabled={pluginSettings?.openSubtitlesEnabled?.locked}
              value={settings.openSubtitlesEnabled}
              onValueChange={(value) =>
                updateSettings({ openSubtitlesEnabled: value })
              }
            />
          </ListItem>
          <OpenSubtitlesKeyField />
        </ListGroup>
      </View>
    );
  },
);

SubtitleToggles.displayName = "SubtitleToggles";

function OpenSubtitlesKeyField() {
  const { t } = useTranslation();
  const { key, language, account, locked, pending, failed, verifyAndSave } =
    useOpenSubtitlesKey();
  const [draftLanguage, setDraftLanguage] = React.useState<OpenSubtitlesLanguage>();
  const selectedLanguage = draftLanguage ?? language;
  const [draft, setDraft] = React.useState<string>();
  const [busy, setBusy] = React.useState(false);
  const testing = React.useRef(false);
  const candidate = (draft ?? key ?? "").trim();
  const [userDraft, setUserDraft] = React.useState<string>();
  const [passwordDraft, setPasswordDraft] = React.useState<string>();
  const username = (userDraft ?? account?.username ?? "").trim();
  const password = passwordDraft ?? account?.password ?? "";
  const disabled = !candidate || busy || pending || locked || !!username !== !!password;

  async function save() {
    if (disabled || testing.current) return;
    testing.current = true;
    setBusy(true);
    try {
      await verifyAndSave(candidate, selectedLanguage, username ? { username, password } : undefined);
      setUserDraft(undefined);
      setPasswordDraft(undefined);
      setDraftLanguage(undefined);
      setDraft(undefined);
      toast.success(t("open_subtitles.saved"));
    } catch (error) {
      toast.error(t(subtitleErrorKey(error, "storage")) + subtitleDiagnostic(error));
    } finally {
      testing.current = false;
      setBusy(false);
    }
  }

  return (
    <View style={{ padding: 16, rowGap: 12 }}>
      <Text className='text-xs text-gray-400'>
        {t("home.settings.subtitles.opensubtitles_api_key")}
      </Text>
      <Input
        editable={!locked && !busy && !pending}
        accessibilityLabel={t(
          "home.settings.subtitles.opensubtitles_api_key",
        )}
        extraClassName='border border-neutral-700'
        placeholder={t(
          "home.settings.subtitles.opensubtitles_api_key_placeholder",
        )}
        value={draft ?? key ?? ""}
        onChangeText={setDraft}
        autoCapitalize='none'
        autoCorrect={false}
        secureTextEntry
      />
      <Text
        accessibilityRole='link'
        style={{ color: Colors.primaryLightRGB }}
        onPress={() =>
          Linking.openURL("https://www.opensubtitles.com/en/consumers")
        }
      >
        {t("preferences.api_link")}
      </Text>
      {!locked && (
        <>
          <Text className='text-xs text-gray-400'>{t("open_subtitles.account")}</Text>
          <Input
            editable={!busy && !pending}
            accessibilityLabel={t("open_subtitles.username")}
            placeholder={t("open_subtitles.username")}
            extraClassName='border border-neutral-700'
            autoCapitalize='none'
            autoCorrect={false}
            value={userDraft ?? account?.username ?? ""}
            onChangeText={setUserDraft}
          />
          <Input
            editable={!busy && !pending}
            accessibilityLabel={t("open_subtitles.password")}
            placeholder={t("open_subtitles.password")}
            extraClassName='border border-neutral-700'
            autoCapitalize='none'
            autoCorrect={false}
            secureTextEntry
            value={password}
            onChangeText={setPasswordDraft}
          />
        </>
      )}
      {!locked && (
        <View style={{ rowGap: 8 }} accessibilityRole='radiogroup'>
          <Text className='text-xs text-gray-400'>
            {t("home.settings.subtitles.subtitle_language")}
          </Text>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
            {(["en", "de"] as const).map((code) => {
              const checked = selectedLanguage === code;
              return (
                <TouchableOpacity
                  key={code}
                  accessibilityRole='radio'
                  accessibilityState={{ checked, disabled: busy || pending }}
                  disabled={busy || pending}
                  onPress={() => setDraftLanguage(code)}
                  className='flex-row items-center justify-center rounded-xl border p-3'
                  style={{
                    flexGrow: 1,
                    flexBasis: 112,
                    columnGap: 8,
                    borderColor: checked ? "#c084fc" : "#404040",
                  }}
                >
                  <Ionicons
                    name={checked ? "radio-button-on" : "radio-button-off"}
                    color={checked ? "#c084fc" : "#a3a3a3"}
                    size={20}
                  />
                  <Text style={{ flexShrink: 1 }}>
                    {t(code === "en" ? "open_subtitles.english" : "open_subtitles.german")}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>
      )}
      {!locked && (
        <TouchableOpacity
          accessibilityRole='button'
          disabled={disabled}
          onPress={save}
          className='flex-row items-center justify-center rounded-xl border border-purple-400 p-3'
          style={{ columnGap: 8, opacity: disabled && !busy ? 0.5 : 1 }}
        >
          {busy ? (
            <ActivityIndicator color='#c084fc' />
          ) : (
            <Ionicons name='checkmark' size={20} color='#c084fc' />
          )}
          <Text style={{ flexShrink: 1, textAlign: "center" }}>
            {t("open_subtitles.save")}
          </Text>
        </TouchableOpacity>
      )}
      <Text className='text-xs text-neutral-400'>
        {t(failed ? "open_subtitles.storage" : "open_subtitles.hint")}
      </Text>
    </View>
  );
}
