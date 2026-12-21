import { Ionicons } from "@expo/vector-icons";
import { useTranslation } from "react-i18next";
import { Pressable } from "react-native";
import { FilterSheetContent } from "@/components/filters/FilterSheetContent";
import { type DiscoverMode, useDiscoverMode } from "@/hooks/useDiscoverMode";
import { useGlobalModal } from "@/providers/GlobalModalProvider";

export function ModeButton() {
  const { mode, setMode } = useDiscoverMode();
  const { t } = useTranslation();
  const { showModal, hideModal } = useGlobalModal();
  const title = t("diskovarr.mode");
  return (
    <Pressable
      accessibilityRole='button'
      accessibilityLabel={title}
      accessibilityValue={{ text: t(`diskovarr.${mode}`) }}
      className='p-2'
      hitSlop={4}
      onPress={() =>
        showModal(
          <FilterSheetContent<DiscoverMode>
            compact
            selectedColor="#ad65ef"
            title={title}
            data={["for_you", "charts"]}
            initialValues={[mode]}
            renderItemLabel={(item) => t(`diskovarr.${item}`)}
            set={([item]) => setMode(item)}
            onClose={hideModal}
          />,
        )
      }
    >
      <Ionicons name='options-outline' size={24} color='#ad65ef' />
    </Pressable>
  );
}
