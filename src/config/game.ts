import { skills, ids, effects, type Skill } from "./skills";
export const game = {
  version: "0.9.2",
  skillMaster: true,
  arcade: {
    duel: 30000,
    fee: 0.2,
    cashback: 0.05,
    round: 60000,
    close: 45000,
    multiplier: 5,
    draw: 50000,
    labels: ["1", "i", "−1", "−i"],
  },
  encounter: {
    delay: 60000,
    period: 180000,
    duration: 90000,
    perTeam: 4,
    points: true,
    pair: 100000,
    group: 20000,
  },
  slot: {
    free: [60000, 80000],
    stakes: [5000, 10000, 20000, 50000, 100000],
    divisor: 1,
    limit: 15,
    multipliers: [-1, -1, 1, 3],
  },
  battle: {
    expanded: true,
    duelGain: 5,
    stakes: [5000, 10000, 20000, 50000],
    divisor: 5,
    limit: 5,
    ttl: 90000,
    cpu: 2 / 3,
  },
  fusion: { limit: 2 },
  skills,
  effects,
  seconds: 600,
  initial: { re: 100000, im: 0 },
  initialCards: ["rotate_p60", "reverse", "real_bonus"] as Skill[],
  bankruptcy: {
    resetActions: true,
    limit: 2,
    cards: 2,
    balance: { re: 100000, im: 0 },
  },
  emergency: 1,
  trades: 15,
  draw: { limit: 10, cost: 10000, weights: { N: 70, R: 25, SSR: 5 } },
  market: {
    interval: 90000,
    angles: [60, 180, 300, 120, 0, 240, 60],
    range: 30,
    justRange: 5,
    just: 100000,
    hit: 60000,
    base: 20000,
    feverMultiplier: 2,
  },
  social: { limit: 3, ttl: 30000, bonuses: [30000, 50000, 70000], wishes: 3 },
  campaign: {
    registration: { card: "rotate_n60" as Skill, limit: 3 },
    trade: { card: "real_bonus" as Skill, limit: 3 },
  },
  shop: {
    common: ["rotate_p60", "reverse", "real_bonus"] as Skill[],
    normal: [
      "rotate_n60",
      "imaginary",
      "conjugate",
      "imaginary_bonus",
    ] as Skill[],
    rare: [
      "absolute",
      "dark_real",
      "dark_imaginary",
      "amplifier",
      "complex_boost",
    ] as Skill[],
  },
};
export type Config = typeof game;
export function validate(c: Config) {
  const catalog = Object.values(c.shop).flat();
  const weights = Object.values(c.draw.weights);
  if (
    new Set(catalog).size !== 12 ||
    catalog.length !== 12 ||
    catalog.some((id) => !c.skills[id]?.shop) ||
    Object.keys(c.skills).length !== 25
  )
    throw Error("品ぞろえが不正です");
  if (
    weights.some((w) => !Number.isInteger(w) || w < 0) ||
    weights.reduce((a, b) => a + b, 0) !== 100
  )
    throw Error("確率が不正です");
  for (const id of ids) {
    const s = c.skills[id];
    if (!!s.shop !== catalog.includes(id) || !!s.shop !== s.limit > 0)
      throw Error("販売設定が不正です");
    for (const p of [s.shop, s.trade])
      if (
        p &&
        (!Number.isSafeInteger(p.re) ||
          !Number.isSafeInteger(p.im) ||
          p.re < 0 ||
          p.im < 0 ||
          !(p.re || p.im))
      )
        throw Error("価格が不正です");
  }
}
validate(game);
