import { Platform } from "react-native";
import { TVLibraries } from "@/components/library/TVLibraries";
import { LibraryPage } from "./[libraryId]";

export default function LibrariesPage() {
  if (Platform.isTV) {
    return <TVLibraries />;
  }

  return <LibraryPage combined />;
}
