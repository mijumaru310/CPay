import { test } from "node:test";
import assert from "node:assert/strict";
import {
  yen as y,
  cents,
  format,
  rotate,
  add,
  subtract,
  multiply,
  scale,
  conjugate,
  angle,
  difference,
  magnitude,
  rank,
  pay,
} from "../src/lib/complex";
test("C1 precision, normalization, validation", () => {
  assert.deepEqual(y(500.25, -300.5), { re: 50025, im: -30050 });
  assert.deepEqual(y(1.005, -1.005), cents(101, -101));
  assert.equal(format(y(-0)), "0円");
  assert.equal(format(y(0, -5)), "−5i円");
  assert.equal(format(y(1, 2)), "1＋2i円");
  for (const v of [Infinity, NaN, 1e16]) assert.throws(() => y(v));
});
test("C2 arithmetic and rotation", () => {
  const z = y(1000);
  assert.deepEqual(add(z, y(0, 1)), y(1000, 1));
  assert.deepEqual(subtract(z, z), y(0));
  assert.deepEqual(rotate(z, 60), y(500, 866.03));
  assert.deepEqual(rotate(z, -60), y(500, -866.03));
  assert.deepEqual(rotate(z, 90), y(0, 1000));
  assert.deepEqual(rotate(z, 180), y(-1000));
  assert.equal(rotate(cents(-1), 60).re, -1);
  assert.equal(rotate(cents(1), 30).im, 1);
  assert.deepEqual(multiply(y(1, 1), y(1, 1)), y(0, 2));
  assert.deepEqual(scale(cents(-1), 1.5), cents(-2));
  assert.deepEqual(conjugate(y(100, 400)), y(100, -400));
  assert.equal(magnitude(y(300, 400)), 500);
  assert.equal(angle(y(0)), null);
  assert.equal(difference(350, 0), 10);
  for (let d = -180; d <= 180; d++)
    assert.ok(Math.abs(magnitude(rotate(z, d)) - 1000) < 0.008);
});
test("C3 component payments", () => {
  const z = y(100, -400);
  assert.deepEqual(pay(z, y(50)), y(50, -400));
  assert.deepEqual(pay(z, y(100)), y(0, -400));
  assert.deepEqual(pay(y(-100, 400), y(0, 40)), y(-100, 360));
  for (const p of [
    y(120),
    y(0, 40),
    y(10, 38),
    y(0),
    y(-1),
    { re: 0.1, im: 0 },
    { re: Infinity, im: 0 },
  ])
    assert.throws(() => pay(z, p));
  assert.deepEqual(z, y(100, -400));
});
test("R1 exact ranks", () => {
  const ranks = (...balances: ReturnType<typeof y>[]) =>
    rank(balances.map((balance, i) => ({ balance, i })));
  assert.deepEqual(
    ranks(y(1500), y(1200, 1600), y(-2000, -1500)).map((r) => r.i),
    [2, 1, 0],
  );
  assert.deepEqual(
    ranks(y(1000), y(-1000), y(999)).map((r) => r.rank),
    [1, 1, 3],
  );
  assert.equal(ranks(y(1000), y(1000, 0.01))[0].i, 1);
  assert.equal(ranks(cents(2 ** 50), cents(2 ** 50, 1))[0].i, 1);
});
