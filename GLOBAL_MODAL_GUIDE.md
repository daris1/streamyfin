# Global bottom sheet

[GlobalModalProvider](providers/GlobalModalProvider.tsx) owns one sheet.
[GlobalModal](components/GlobalModal.tsx) renders it in [the root layout](app/_layout.tsx).
Call `useGlobalModal()` in a component to get `showModal`, `hideModal` and `isVisible`.

```tsx
const { showModal } = useGlobalModal();
const open = () => showModal(<SheetView><MyContent /></SheetView>);
```

Use [SheetView or SheetScrollView](components/common/SheetContent.tsx) for safe
bottom padding. For a FlatList use `useSheetContentPadding()` from the same file.
Pass `{ enableContentPanningGesture: false }` as the second argument for content
with its own drag gestures. See `ModalOptions` in the provider for supported options.

See [nested dropdowns](docs/nested-modals.md) and [TV modals](docs/tv-modal-guide.md).
