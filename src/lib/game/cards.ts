import type { Card } from "./model";
import type { Config } from "../../config/game";
export const orderings = ["入手順", "新しい順", "レア度順", "名前順"];
export function stacks(list: Card[], selected: string) {
  const groups = new Map<string, Card[]>();
  for (const card of list) {
    const key = card.code ? "qr:" + card.id : card.skill;
    const group = groups.get(key);
    if (group) group.push(card);
    else groups.set(key, [card]);
  }
  return Array.from(groups.values(), (group) => ({
    card: group.find((x) => x.id === selected) ?? group[0],
    count: group.length,
  }));
}
export function sortedCards(list: Card[], order: string, c: Config) {
  const cards = list.slice();
  const weight = { N: 0, R: 1, SSR: 2 };
  if (order === "新しい順") return cards.reverse();
  if (order === "レア度順")
    cards.sort(
      (a, b) =>
        weight[c.skills[b.skill].rarity] - weight[c.skills[a.skill].rarity],
    );
  if (order === "名前順")
    cards.sort((a, b) =>
      c.skills[a.skill].name.localeCompare(c.skills[b.skill].name, "en"),
    );
  return cards;
}
