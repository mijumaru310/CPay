import Decimal from "decimal.js";
const D = Decimal.clone({ precision: 55, rounding: Decimal.ROUND_HALF_UP });
export type Balance = { re: number; im: number };
export function cents(re: number, im = 0): Balance {
  if (!Number.isSafeInteger(re) || !Number.isSafeInteger(im))
    throw RangeError("残高が範囲外です");
  return { re: re || 0, im: im || 0 };
}
function round(x: Decimal) {
  return x.toDecimalPlaces(0).toNumber();
}
export function yen(re: number, im = 0) {
  return cents(round(new D(re).times(100)), round(new D(im).times(100)));
}
export function format(z: Balance) {
  const { re, im } = cents(z.re, z.im);
  const f = (x: number) => new D(x).div(100).toFixed().replace("-", "−");
  return (
    (re || !im ? f(re) : "") +
    (im ? (re && im > 0 ? "＋" : "") + f(im) + "i" : "") +
    "円"
  );
}
export const add = (a: Balance, b: Balance) => cents(a.re + b.re, a.im + b.im);
export const subtract = (a: Balance, b: Balance) =>
  cents(a.re - b.re, a.im - b.im);
export const conjugate = (a: Balance) => cents(a.re, -a.im);
export function squared(z: Balance) {
  return BigInt(z.re) ** 2n + BigInt(z.im) ** 2n;
}
const length = (z: Balance) => new D(squared(z).toString()).sqrt();
export const magnitude = (z: Balance) => length(z).div(100).toNumber();
export const absolute = (z: Balance) => cents(round(length(z)));
export function scale(z: Balance, k: Decimal.Value) {
  return cents(round(new D(z.re).times(k)), round(new D(z.im).times(k)));
}
function product(a: Balance, x: Decimal, y: Decimal) {
  return cents(
    round(x.times(a.re).minus(y.times(a.im))),
    round(x.times(a.im).plus(y.times(a.re))),
  );
}
export const multiply = (a: Balance, b: Balance) =>
  product(a, new D(b.re).div(100), new D(b.im).div(100));
export function square(z: Balance, divisor: number, max: number) {
  const denominator = D.max(divisor * 100, length(z).div(max));
  return product(z, new D(z.re).div(denominator), new D(z.im).div(denominator));
}
export function radial(z: Balance, amount: number) {
  return !z.re && !z.im
    ? cents(amount)
    : scale(z, new D(amount).div(length(z)).plus(1));
}
const circle = (a: number) => ((a % 360) + 360) % 360;
export function angle(z: Balance) {
  return z.re || z.im ? circle((Math.atan2(z.im, z.re) * 180) / Math.PI) : null;
}
export function difference(a: number, b: number) {
  const d = circle(a - b);
  return Math.min(d, 360 - d);
}
const pi = D.acos(-1);
export function rotate(z: Balance, degrees: number) {
  if (!Number.isInteger(degrees)) throw Error("角度が不正です");
  const t = circle(degrees);
  const a = pi.times(t).div(180);
  // Exact half coefficients are needed for 0.01 yen at 30/60 degrees.
  const cos = (deg: number, v: Decimal) =>
    deg % 60 === 0
      ? new D([1, 0.5, -0.5, -1, -0.5, 0.5][deg / 60])
      : deg % 90 === 0
        ? new D(0)
        : v;
  return product(z, cos(t, a.cos()), cos(circle(90 - t), a.sin()));
}
export function shortage(z: Balance, p: Balance) {
  cents(z.re, z.im);
  cents(p.re, p.im);
  if (p.re < 0 || p.im < 0 || !(p.re || p.im)) throw Error("価格が不正です");
  const parts = [
    p.re && z.re < p.re ? "実部" : "",
    p.im && z.im < p.im ? "虚部" : "",
  ].filter(Boolean);
  return parts.length ? parts.join("と") + "の残高が不足しています" : "";
}
export function pay(z: Balance, p: Balance) {
  const reason = shortage(z, p);
  if (reason) throw Error(reason);
  return subtract(z, p);
}
export function rank<T extends { balance: Balance }>(rows: T[]) {
  const list = rows
    .map((row) => ({ row, value: squared(row.balance) }))
    .sort((a, b) => (a.value === b.value ? 0 : a.value > b.value ? -1 : 1));
  let place = 0;
  return list.map(({ row, value }, i) => {
    if (!i || value !== list[i - 1].value) place = i + 1;
    return { ...row, rank: place };
  });
}
