import { FlashList } from "@shopify/flash-list";
import type React from "react";
import { Text } from "../common/Text";

type SearchItemWrapperProps<T> = {
  items: T[];
  renderItem: (item: T) => React.ReactElement | null;
  header: string;
};

export const SearchItemWrapper = <T,>({
  items,
  renderItem,
  header,
}: SearchItemWrapperProps<T>) => {
  if (!items.length) return null;

  return (
    <>
      <Text className='font-bold text-lg px-4 mb-2'>{header}</Text>
      <FlashList
        keyboardShouldPersistTaps='handled'
        horizontal
        contentContainerStyle={{
          paddingHorizontal: 16,
          paddingBottom: 8,
        }}
        showsHorizontalScrollIndicator={false}
        keyExtractor={(_, index) => index.toString()}
        data={items}
        renderItem={({ item }) => (item ? renderItem(item) : null)}
      />
    </>
  );
};
