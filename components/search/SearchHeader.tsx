import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { TextInput, View } from "react-native";
import { HeaderButton } from "@/components/common/HeaderButton";
import { HeaderIcon } from "@/components/common/HeaderIcon";
import { Colors } from "@/constants/Colors";
import { useDismissKeyboardOnLeave } from "@/hooks/useDismissKeyboardOnLeave";
import { useSafeAreaInsets } from "@/hooks/useSafeAreaInsets";

export function SearchButton({ onPress }: { onPress: () => void }) {
  const { t } = useTranslation();
  return (
    <HeaderButton
      accessibilityRole='button'
      accessibilityLabel={t("tabs.search")}
      onPress={onPress}
    >
      <HeaderIcon name='search' tintColor='white' />
    </HeaderButton>
  );
}

// Keep keystrokes inside the header so the grid only sees settled queries.
export function SearchHeader({
  onQuery,
  onClose,
}: {
  onQuery: (query: string) => void;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  useDismissKeyboardOnLeave();
  const insets = useSafeAreaInsets();
  const [text, setText] = useState("");
  useEffect(() => {
    const query = text.trim();
    if (!query) {
      onQuery("");
      return;
    }
    const timer = setTimeout(() => onQuery(query), 200);
    return () => clearTimeout(timer);
  }, [text, onQuery]);

  return (
    <View
      className='flex-row items-center gap-4 pb-2'
      style={{
        backgroundColor: Colors.navigation,
        paddingTop: insets.top + 8,
        paddingLeft: insets.left + 16,
        paddingRight: insets.right + 20,
      }}
    >
      <TextInput
        autoFocus
        autoCorrect={false}
        returnKeyType='search'
        accessibilityLabel={t("tabs.search")}
        placeholder={t("search.search")}
        placeholderTextColor='#aaa'
        className='flex-1 rounded-full bg-neutral-800 px-4 text-base text-white'
        style={{ minHeight: 44 }}
        value={text}
        onChangeText={setText}
      />
      <HeaderButton
        accessibilityRole='button'
        accessibilityLabel={t("common.close")}
        onPress={onClose}
      >
        <HeaderIcon name='close' tintColor='white' />
      </HeaderButton>
    </View>
  );
}
