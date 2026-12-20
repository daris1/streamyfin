import type { PropsWithChildren } from "react";
import { ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "@/hooks/useSafeAreaInsets";

export function SettingsPage({ children }: PropsWithChildren) {
  const insets = useSafeAreaInsets();
  return (
    <ScrollView
      contentInsetAdjustmentBehavior='automatic'
      automaticallyAdjustKeyboardInsets
      keyboardShouldPersistTaps='handled'
      contentContainerStyle={{
        paddingLeft: insets.left + 16,
        paddingRight: insets.right + 16,
        paddingTop: 16,
        paddingBottom: 32 + insets.bottom,
      }}
    >
      <View style={{ width: "100%", maxWidth: 720, alignSelf: "center" }}>
        {children}
      </View>
    </ScrollView>
  );
}
