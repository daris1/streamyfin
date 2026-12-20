import { fireEvent, render, screen } from "@testing-library/react-native";
import { ActiveLibraryFilters } from "./ActiveLibraryFilters";

test("removes one genre independently and resets all three filter sources", async () => {
  const setGenres = jest.fn();
  const clearFilter = jest.fn();
  const clearFavorites = jest.fn();
  const props = {
    setGenres,
    clearFilter,
    clearFavorites,
    genreLabel: (key: string) => key,
  };
  const { rerender } = await render(
    <ActiveLibraryFilters
      {...props}
      genres={["crime", "action"]}
      filterLabel='Played'
      favorites
    />,
  );
  expect(screen.getByText("tabs.favorites")).toBeTruthy();
  fireEvent.press(screen.getByText("crime"));
  expect(setGenres).toHaveBeenCalledWith(["action"]);
  expect(clearFilter).not.toHaveBeenCalled();
  expect(clearFavorites).not.toHaveBeenCalled();
  fireEvent.press(screen.getByText("library.filters.reset_filters"));
  expect(setGenres).toHaveBeenLastCalledWith([]);
  expect(clearFilter).toHaveBeenCalledTimes(1);
  expect(clearFavorites).toHaveBeenCalledTimes(1);
  await rerender(
    <ActiveLibraryFilters {...props} genres={[]} favorites={false} />,
  );
  expect(screen.queryByText("library.filters.reset_filters")).toBeNull();
});
