const aliases = {
  action: [
    "Action",
    "Adventure",
    "Abenteuer",
    "Action & Adventure",
    "Action & Abenteuer",
  ],
  scifi: ["Science Fiction", "Sci-Fi", "Fantasy", "Sci-Fi & Fantasy"],
  history: [
    "War",
    "Kriegsfilm",
    "War & Politics",
    "Krieg & Politik",
    "History",
    "Historie",
    "Geschichte",
  ],
  crime: ["Crime", "Krimi", "Mystery", "Thriller"],
  family: ["Family", "Familie", "Animation"],
  drama: ["Drama"],
  documentary: ["Documentary", "Dokumentarfilm", "Dokumentation"],
  horror: ["Horror"],
  comedy: ["Comedy", "Komödie"],
  romance: ["Romance", "Liebesfilm", "Romantik"],
};

const normalize = (name: string) =>
  name
    .trim()
    .toLowerCase()
    .replace(/\s+(and|und|&)\s+/g, " & ");
const category = new Map<string, string>();
for (const [key, names] of Object.entries(aliases)) {
  for (const name of [key, ...names]) category.set(normalize(name), key);
}

// Preserve the server's spelling for the single OR query shared by grid and queue.
export function videoGenreGroups(
  names: string[] = Object.values(aliases).flat(),
) {
  const groups = new Map<string, string[]>();
  for (const name of new Set(names)) {
    const key = category.get(normalize(name));
    if (key) {
      const members = groups.get(key) ?? [];
      members.push(name);
      groups.set(key, members);
    }
  }
  return groups;
}

// Accept saved pre-grouping names and ignore unavailable groups in narrower views.
export function selectedVideoGenres(
  values: string[],
  groups: Map<string, string[]>,
) {
  return [
    ...new Set(
      values.flatMap((value) => {
        const key = category.get(normalize(value));
        return key && groups.has(key) ? [key] : [];
      }),
    ),
  ];
}
