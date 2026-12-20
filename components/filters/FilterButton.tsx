import { skipToken, useQuery } from "@tanstack/react-query";
import type { ViewProps } from "react-native";
import { useGlobalModal } from "@/providers/GlobalModalProvider";
import { FilterChip } from "./FilterChip";
import { FilterSheetContent } from "./FilterSheetContent";

interface FilterButtonProps<T> extends ViewProps {
  id: string;
  queryKey: string;
  values: T[];
  title: string;
  set: (value: T[]) => void;
  renderItemLabel: (item: T) => string;
  multiple?: boolean;
  clearable?: boolean;
  compact?: boolean;
  includeSelected?: boolean;
  icon?: "filter" | "sort";
}

// One or the other: a chip given neither would render and never open.
type FilterSource<T> =
  | { queryFn: (params: any) => Promise<any>; options?: undefined }
  // Options the caller already holds. The query is skipped.
  | { options: T[]; queryFn?: undefined };

export const FilterButton = <T,>({
  id,
  queryFn,
  options,
  queryKey,
  set,
  values, // selected values
  title,
  renderItemLabel,
  multiple = false,
  compact = false,
  clearable = false,
  includeSelected = false,
  icon = "filter",
  ...props
}: FilterButtonProps<T> & FilterSource<T>) => {
  const { showModal, hideModal } = useGlobalModal();

  const { data } = useQuery<T[]>({
    queryKey: ["filters", title, queryKey, id],
    // Not undefined: React Query logs a missing queryFn on every render, even
    // for a disabled query. The token also disables it.
    queryFn: queryFn ?? skipToken,
    staleTime: 0,
    enabled: !!id && !!queryFn && !!queryKey,
  });
  // A genre selected in All must remain removable in a narrower view.
  const filters =
    includeSelected && values.length
      ? [...new Set([...(options ?? data ?? []), ...values])]
      : (options ?? data);

  const openSheet = () => {
    if (!filters?.length) return;
    showModal(
      <FilterSheetContent<T>
        title={title}
        data={filters}
        initialValues={values}
        set={set}
        renderItemLabel={renderItemLabel}
        multiple={multiple}
        compact={compact}
        clearable={clearable}
        onClose={hideModal}
      />,
      // No snap points: the sheet grows with its options and stops at the
      // shared ceiling, so a two-entry sort order opens small.
    );
  };

  return (
    <FilterChip
      {...props}
      label={multiple && values.length ? `${title} (${values.length})` : title}
      active={values.length > 0}
      dimmed={filters?.length === 0}
      icon={icon}
      onPress={openSheet}
    />
  );
};
