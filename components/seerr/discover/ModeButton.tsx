import { Ionicons } from "@expo/vector-icons";
import { useTranslation } from "react-i18next";
import { HeaderButton } from "@/components/common/HeaderButton";
import { FilterSheetContent } from "@/components/filters/FilterSheetContent";
import { type DiscoverMode, useDiscoverMode } from "@/hooks/useDiscoverMode";
import { useGlobalModal } from "@/providers/GlobalModalProvider";
import { RatingFilter } from "./RatingFilter";

export function ModeButton() {
  const { mode, setMode } = useDiscoverMode();
  const { t } = useTranslation();
  const { showModal } = useGlobalModal();
  const title = t("diskovarr.mode");
  return (
    <HeaderButton
      accessibilityRole='button'
      accessibilityLabel={title}
      accessibilityValue={{ text: t(`diskovarr.${mode}`) }}
      onPress={() =>
        showModal(
          <FilterSheetContent<DiscoverMode>
            compact
            largeRows
            selectedColor='#ad65ef'
            title={title}
            data={["for_you", "charts"]}
            initialValues={[mode]}
            renderItemLabel={(item) => t(`diskovarr.${item}`)}
            set={([item]) => setMode(item)}
            footer={<RatingFilter />}
          />,
          {
            backgroundStyle: { backgroundColor: "#191919", borderRadius: 20 },
            handleIndicatorStyle: { backgroundColor: "white", width: 30 },
          },
        )
      }
    >
      <Ionicons name='options-outline' size={24} color='#ad65ef' />
    </HeaderButton>
  );
}
