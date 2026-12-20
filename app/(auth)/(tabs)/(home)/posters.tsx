import { useLocalSearchParams } from "expo-router";
import { HomePosters } from "@/components/home/HomePosters";

export default function Posters() {
  const { shelf } = useLocalSearchParams();
  if (shelf !== "movies" && shelf !== "series" && shelf !== "favorites")
    return null;
  return <HomePosters shelf={shelf} grid />;
}
