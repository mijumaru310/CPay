import { game, type Config } from "../../config/game";
import { type Skill } from "../../config/skills";
import {
  type Balance,
  absolute,
  add,
  angle,
  cents,
  conjugate,
  difference,
  multiply,
  radial,
  rotate,
  scale,
  square,
  squared,
} from "../complex";
export function apply(
  z: Balance,
  id: Skill,
  c: Config = game,
  degrees?: number,
  roll?: number,
) {
  const e = c.effects;
  switch (id) {
    case "rotate_p60":
    case "rotate_n60":
    case "imaginary":
    case "reverse":
      return rotate(z, e[id]);
    case "swap":
      return cents(z.im, z.re);
    case "mirror":
      return cents(-z.re, z.im);
    case "split":
      return add(z, e.split);
    case "vertical":
      return scale(cents(0, z.im), e.vertical);
    case "sync": {
      const a = Math.abs(z.re),
        b = Math.abs(z.im);
      return scale(
        z,
        Math.min(a, b) * e.sync.ratio >= Math.max(a, b)
          ? e.sync.hit
          : e.sync.miss,
      );
    }
    case "reboot":
      return radial(
        z,
        squared(z) <= BigInt(e.reboot.threshold) ** 2n
          ? e.reboot.hit
          : e.reboot.base,
      );
    case "cross":
      return Math.sign(z.re) * Math.sign(z.im) === -1 ? scale(z, e.cross) : z;
    case "merge":
      return scale(cents(Math.abs(z.re) + Math.abs(z.im)), e.merge);
    case "conjugate":
      return conjugate(z);
    case "absolute":
      return absolute(z);
    case "euler":
      if (
        typeof degrees !== "number" ||
        !Number.isInteger(degrees) ||
        Math.abs(degrees) > e.euler
      )
        throw Error("角度は−180〜180°の整数です");
      return scale(rotate(z, degrees), e.eulerScale ?? 1);
    case "real_bonus":
    case "imaginary_bonus":
    case "dark_real":
    case "dark_imaginary":
      return add(z, e[id]);
    case "amplifier":
    case "double":
      return scale(z, e[id]);
    case "complex_boost":
      return multiply(z, e[id]);
    case "square":
      return square(z, e.square.divisor, e.square.max);
    case "projection":
      return scale(cents(z.re), e.projection);
    case "schrodinger":
      if (roll === undefined || !(roll >= 0 && roll < 1))
        throw Error("抽選が必要です");
      return scale(
        z,
        roll < e.schrodinger.chance ? e.schrodinger.win : e.schrodinger.lose,
      );
  }
}
export function draw(r: number, t: number, c: Config = game) {
  if (!(r >= 0 && r < 1 && t >= 0 && t < 1)) throw Error("抽選が不正です");
  const { N, R } = c.draw.weights;
  const rarity = r < N / 100 ? "N" : r < (N + R) / 100 ? "R" : "SSR";
  const pool = (Object.keys(c.skills) as Skill[]).filter(
    (id) => c.skills[id].rarity === rarity,
  );
  return pool[Math.floor(t * pool.length)];
}
export function slotSpin(roll: number, stake: number, c: Config = game) {
  const bits = Math.floor(roll * 8)
    .toString(2)
    .padStart(3, "0");
  const ones = bits.split("1").length - 1;
  const delta =
    stake === 0
      ? c.slot.free[Number(bits[0])]
      : stake * c.slot.multipliers[ones];
  return { bits, delta };
}
export function market(
  z: Balance,
  start: number,
  end: number,
  now: number,
  c: Config = game,
) {
  if (now < start || now >= end) return null;
  const m = c.market,
    index = Math.floor((now - start) / m.interval);
  const target = m.angles[index % m.angles.length],
    direction = angle(z),
    until = Math.min(start + (index + 1) * m.interval, end);
  const justRange = m.justRange ?? -1,
    just = m.just ?? m.hit,
    feverMultiplier = m.feverMultiplier ?? 1;
  const diff = direction !== null ? difference(direction, target) : null;
  const tier: "just" | "hit" | "base" =
    diff !== null && justRange >= 0 && diff <= justRange
      ? "just"
      : diff !== null && diff <= m.range
        ? "hit"
        : "base";
  const fever = feverMultiplier > 1 && end - now <= m.interval;
  const raw = tier === "just" ? just : tier === "hit" ? m.hit : m.base;
  const amount = raw * (fever ? feverMultiplier : 1);
  return {
    index,
    target,
    until,
    amount,
    tier,
    fever,
    next: until < end ? m.angles[(index + 1) % m.angles.length] : null,
    after: radial(z, amount),
  };
}
