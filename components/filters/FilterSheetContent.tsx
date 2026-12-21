import { Ionicons } from "@expo/vector-icons";
import { BottomSheetFlatList } from "@gorhom/bottom-sheet";
import isEqual from "lodash/isEqual";
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { StyleSheet, TouchableOpacity, View } from "react-native";
import { Input } from "@/components/common/Input";
import { useSheetContentPadding } from "@/components/common/SheetContent";
import { Text } from "@/components/common/Text";
import { FILTER_SINGLE_CHOICE_CLOSE_DELAY_MS } from "@/constants/Values";

interface Props<T> {
  title: string;
  data: T[];
  initialValues: T[];
  set: (value: T[]) => void;
  renderItemLabel: (item: T) => string;
  multiple?: boolean;
  clearable?: boolean;
  compact?: boolean;
  largeRows?: boolean;
  selectedColor?: string;
  footer?: React.ReactElement;
  onClose?: () => void;
}

const SEARCH_THRESHOLD = 15;
const ROW_RADIUS = 20;

// Module level so the list does not see a new separator component each render.
const RowSeparator = () => (
  <View
    style={{ height: StyleSheet.hairlineWidth }}
    className='bg-neutral-700'
  />
);

/**
 * Same selection semantics as a deep `isEqual` scan, cheap first: a same-value
 * check covers primitives and shared references, and only object items fall
 * back to structural comparison.
 */
const sameEntry = <T,>(a: T, b: T): boolean => {
  if (Object.is(a, b)) return true;
  return (
    a !== null &&
    b !== null &&
    typeof a === "object" &&
    typeof b === "object" &&
    isEqual(a, b)
  );
};

/**
 * Sheet content for FilterButton, rendered inside the GlobalModal bottom
 * sheet. The GlobalModal stores its content as a static snapshot, so this
 * component owns the selection state locally and mirrors changes back to the
 * caller through `set`.
 *
 * Uses a virtualized BottomSheetFlatList — filter lists (genres, tags, years)
 * can contain thousands of entries.
 *
 * The sheet sizes itself to this content, and it measures the scrollable's
 * content rather than the view tree: a title sitting next to the list is not
 * counted, and the sheet then opens too short and clips its last rows. So the
 * title, the count and the search box are the list's header instead.
 */
export const FilterSheetContent = <T,>({
  title,
  data,
  initialValues,
  set,
  renderItemLabel,
  multiple = false,
  compact = false,
  largeRows = false,
  selectedColor = "white",
  clearable = false,
  footer,
  onClose,
}: Props<T>) => {
  const { t } = useTranslation();
  const padding = useSheetContentPadding();

  const [values, setValues] = useState<T[]>(initialValues);
  const [search, setSearch] = useState("");

  const showSearch = !compact && data.length > SEARCH_THRESHOLD;

  const filteredData = useMemo(() => {
    if (!search || !showSearch) return data;
    const query = search.toLowerCase();
    return data.filter((item) =>
      renderItemLabel(item).toLowerCase().includes(query),
    );
  }, [data, search, showSearch, renderItemLabel]);

  const selectedSet = useMemo(() => new Set(values), [values]);

  // O(1) for primitives and shared references; the deep scan only runs for
  // object items the caller did not share a reference with.
  const isSelected = (item: T) =>
    selectedSet.has(item) ||
    (item !== null &&
      typeof item === "object" &&
      values.some((v) => isEqual(v, item)));

  const select = (item: T) => {
    const selected = isSelected(item);
    if (multiple) {
      const next = selected
        ? values.filter((v) => !sameEntry(v, item))
        : values.concat(item);
      setValues(next);
      set(next);
    } else {
      if (!selected || clearable) {
        const next = selected ? [] : [item];
        setValues(next);
        set(next);
      }
      if (onClose)
        setTimeout(() => onClose(), FILTER_SINGLE_CHOICE_CLOSE_DELAY_MS);
    }
  };

  const header = useMemo(
    () => (
      <>
        <Text
          className={largeRows ? "mb-4 text-[28px]" : "font-bold text-2xl"}
        >
          {title}
        </Text>
        {!compact && (
          <Text className='mb-2 text-neutral-500'>
            {t("search.x_items", { count: data.length })}
          </Text>
        )}
        {showSearch && (
          <Input
            placeholder={t("search.search")}
            className='my-2 border-neutral-800 border'
            value={search}
            onChangeText={setSearch}
            returnKeyType='done'
          />
        )}
      </>
    ),
    [compact, largeRows, title, data.length, showSearch, search, t],
  );

  return (
    <BottomSheetFlatList
      data={filteredData}
      keyExtractor={(item, index) => `${renderItemLabel(item)}-${index}`}
      keyboardShouldPersistTaps='handled'
      initialNumToRender={20}
      contentContainerStyle={padding}
      ListHeaderComponent={header}
      ListFooterComponent={footer}
      ItemSeparatorComponent={RowSeparator}
      renderItem={({ item, index }) => {
        const selected = isSelected(item);
        // The rounded block used to come from a wrapper around the list; the
        // list now carries its own header, so the ends round themselves.
        const isFirst = index === 0;
        const isLast = index === filteredData.length - 1;
        return (
          <TouchableOpacity
            onPress={() => select(item)}
            style={{
              ...(largeRows && { minHeight: 66, paddingHorizontal: 16 }),
              borderTopLeftRadius: isFirst ? ROW_RADIUS : 0,
              borderTopRightRadius: isFirst ? ROW_RADIUS : 0,
              borderBottomLeftRadius: isLast ? ROW_RADIUS : 0,
              borderBottomRightRadius: isLast ? ROW_RADIUS : 0,
            }}
            className='bg-neutral-800 px-4 py-3 flex flex-row items-center justify-between'
          >
            <Text className={largeRows ? "shrink text-[17px]" : "flex shrink"}>
              {renderItemLabel(item)}
            </Text>
            <Ionicons
              name={selected ? "radio-button-on" : "radio-button-off"}
              size={largeRows ? 26 : 24}
              color={selected ? selectedColor : "white"}
            />
          </TouchableOpacity>
        );
      }}
    />
  );
};
