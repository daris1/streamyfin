// Accept filenames, paths and sized URLs, but never pass a supplied host,
// query string or fragment to the image loader.
export function imagePath(value: unknown) {
  if (typeof value !== "string") return;
  const file = value.trim().split(/[?#]/, 1)[0].split("/").pop();
  if (file && /^[\w-]+\.(?:jpe?g|png|webp)$/i.test(file)) return "/" + file;
}

export type Artwork = {
  file_path: string;
  iso_639_1: string | null;
  width: number;
  height: number;
  vote_average?: number;
};

export type Gallery = {
  posters?: Artwork[];
  backdrops?: Artwork[];
  logos?: Artwork[];
};

export function artworkPaths(languages: string[]) {
  function priority(image: Artwork) {
    if (!image.iso_639_1) return languages.length;
    const index = languages.indexOf(image.iso_639_1);
    return index < 0 ? languages.length + 1 : index;
  }
  function paths(list: Artwork[] = [], accept = (_: Artwork) => true) {
    if (!Array.isArray(list)) return [];
    const sorted = list
      .filter((image) => image && imagePath(image.file_path) && accept(image))
      .sort(
        (a, b) =>
          priority(a) - priority(b) ||
          (b.vote_average ?? 0) - (a.vote_average ?? 0) ||
          b.width - a.width,
      );
    return [...new Set(sorted.map((image) => imagePath(image.file_path)!))];
  }

  return paths;
}
