import { selectedVideoGenres, videoGenreGroups } from "./videoGenres";

test("the 19 library genres form ten groups", () => {
  const groups = videoGenreGroups([
    "Action",
    "Abenteuer",
    "Action & Adventure",
    "Science Fiction",
    "Fantasy",
    "Sci-Fi & Fantasy",
    "Kriegsfilm",
    "War & Politics",
    "Historie",
    "Krimi",
    "Mystery",
    "Thriller",
    "Familie",
    "Animation",
    "Drama",
    "Dokumentarfilm",
    "Horror",
    "Komödie",
    "Liebesfilm",
  ]);
  expect([...groups.keys()]).toEqual([
    "action",
    "scifi",
    "history",
    "crime",
    "family",
    "drama",
    "documentary",
    "horror",
    "comedy",
    "romance",
  ]);
  expect([...groups.values()].map((names) => names.length)).toEqual([
    3, 3, 3, 3, 2, 1, 1, 1, 1, 1,
  ]);
});

test("saved selections expand once using only available server spellings", () => {
  const groups = videoGenreGroups([
    "Adventure",
    "Action",
    "Action",
    "Crime",
    "Thriller",
    "Other",
  ]);
  expect([...groups.keys()]).toEqual(["action", "crime"]);
  const keys = selectedVideoGenres(
    ["Abenteuer", "action", "Horror", "Krimi", "Mystery"],
    groups,
  );
  expect(keys.flatMap((key) => groups.get(key))).toEqual([
    "Adventure",
    "Action",
    "Crime",
    "Thriller",
  ]);
  expect(selectedVideoGenres(keys, videoGenreGroups([]))).toEqual([]);
});
