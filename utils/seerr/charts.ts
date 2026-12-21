import { keyOf, type PickItem } from "@/utils/diskovarr/model";

// Alternate equal ranks without comparing scores across media types.
export function mergeCharts(first: PickItem[], second: PickItem[] = []) {
  const seen = new Set<string>();
  const result: PickItem[] = [];
  for (let index = 0; index < Math.max(first.length, second.length); index++) {
    for (const item of [first[index], second[index]]) {
      if (!item || seen.has(keyOf(item))) continue;
      seen.add(keyOf(item));
      result.push(item);
    }
  }
  return result;
}
