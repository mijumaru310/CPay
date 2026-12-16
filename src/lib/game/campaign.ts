import { game, type Config } from "../../config/game";
import { type Skill } from "../../config/skills";
export const campaign = game.campaign;
function pairs(pool: Skill[]) {
  return pool.flatMap((a, i) => pool.slice(i + 1).map((b) => [a, b]));
}
export function shopIds(
  randomIndex: (max: number) => number,
  c: Config = game,
) {
  const { common, normal, rare } = c.shop;
  const deck = pairs(normal).flatMap((n) =>
    pairs(rare).map((r) => [...common, ...n, ...r]),
  );
  for (let i = deck.length - 1; i > 0; i--) {
    const j = randomIndex(i + 1);
    if (!Number.isInteger(j) || j < 0 || j > i)
      throw Error("invalid random index");
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}
export function shops(randomIndex: (max: number) => number) {
  return shopIds(randomIndex).map((row) =>
    row.map((id) => game.skills[id].name),
  );
}
export function reward(
  kind: keyof typeof campaign,
  count: number,
  first: boolean,
  c: Config = game,
) {
  return first && count < c.campaign[kind].limit ? c.campaign[kind].card : null;
}
export function shopLabel(shop: Skill[]): { title: string; summary: string } {
  const personal = shop.slice(3);
  const has = (id: Skill) => personal.includes(id);
  let title = "攻守バランス店";
  if (has("amplifier") && has("complex_boost")) title = "倍率ブースト専門店";
  else if (has("dark_real") && has("dark_imaginary")) title = "ダーク資産専門店";
  else if (has("absolute") && (has("amplifier") || has("complex_boost")))
    title = "実軸・倍率特化店";
  else if (has("dark_real") || has("dark_imaginary"))
    title = "マイナス反転攻略店";
  else if (has("absolute")) title = "絶対値集約の店";

  const nHints = [
    has("imaginary_bonus") ? "虚部補充" : "",
    has("imaginary") ? "90°回転" : "",
    has("conjugate") ? "虚部反転" : "",
    has("rotate_n60") ? "逆回転" : "",
  ].filter(Boolean);
  return {
    title,
    summary: nHints.length
      ? "個人枠：" + nHints.join("・") + "が買えます"
      : "個人枠の品ぞろえは他の人と異なります",
  };
}
