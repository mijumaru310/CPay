import type { Balance } from "../complex";

// At one degree per millisecond the free spin joins the braking curve
// with no speed discontinuity. The endpoint is always a sector centre.
export function brakePlan(
  angle: number,
  winner: number,
  count: number,
  remaining: number,
) {
  const duration = Math.max(1700, remaining);
  const offset = (winner * 360) / count;
  const end = Math.round((angle + duration / 2 + offset) / 360) * 360 - offset;
  return {
    duration,
    end,
    angleAt(ms: number) {
      const t = Math.min(1, Math.max(0, ms / duration));
      return (
        angle +
        (end - angle) * t * t * (3 - 2 * t) +
        duration * t * (1 - t) * (1 - t)
      );
    },
  };
}

export function units(raw: string) {
  if (!/^\d*(?:\.\d{0,2})?$/.test(raw) || raw === ".") return NaN;
  const [whole, fraction = ""] = raw.split(".");
  return Number(whole + fraction.padEnd(2, "0"));
}
export function limitStake(
  inputs: string[],
  k: number,
  raw: string,
  balance: Balance,
) {
  raw = raw.replace(/^(\d*\.\d{2})\d+$/, "$1");
  const value = units(raw);
  if (Number.isNaN(value)) return raw === "." ? raw : (inputs[k] ?? "");
  let available = Math.max(0, k % 2 ? balance.im : balance.re);
  for (let j = k % 2; j < inputs.length; j += 2) {
    if (j !== k) available = Math.max(0, available - (units(inputs[j]) || 0));
  }
  if (value <= available) return raw;
  const digits = String(available).padStart(3, "0");
  return digits.slice(0, -2) + (available % 100 ? "." + digits.slice(-2) : "");
}
