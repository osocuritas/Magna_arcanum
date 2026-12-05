export interface Rankable {
  label: string;
}

function fold(value: string): string {
  return value.normalize("NFD").replace(/\p{M}/gu, "").toLocaleLowerCase("es");
}

export function rankCommands<T extends Rankable>(items: T[], query: string): T[] {
  const needle = fold(query.trim());
  if (!needle) return items;
  return items
    .map((item, order) => ({ item, order, at: fold(item.label).indexOf(needle) }))
    .filter((row) => row.at >= 0)
    .sort((a, b) => a.at - b.at || a.order - b.order)
    .map((row) => row.item);
}
