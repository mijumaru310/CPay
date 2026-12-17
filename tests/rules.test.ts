import { test } from "node:test";
import assert from "node:assert/strict";
import { apply, draw, market } from "../src/lib/game/rules";
import { game } from "../src/config/game";
import { ids } from "../src/config/skills";
import { yen as y, rotate } from "../src/lib/complex";
test("S1 every effect", () => {
  const z = y(100, 200),
    f = (id: (typeof ids)[number]) => apply(z, id, game, 0, 0.1);
  const expected = [
    rotate(z, 60),
    rotate(z, -60),
    y(-200, 100),
    y(-100, -200),
    y(100, -200),
    y(223.61),
    y(120, 240),
    y(400, 200),
    y(100, 500),
    y(-300, 200),
    y(100, -200),
    y(120, 240),
    y(0, 250),
    y(180, 360),
    y(-30, 40),
    y(150),
    y(150, 300),
    y(200, 100),
    y(-100, 200),
    y(300, 400),
    y(0, 300),
    y(130, 260),
    y(323.61, 647.21),
    z,
    y(345),
  ];
  assert.deepEqual(ids.map(f), expected);
  for (const a of [-180, 180])
    assert.deepEqual(apply(z, "euler", game, a), y(-120, -240));
  for (const a of [181, 0.5, -181])
    assert.throws(() => apply(z, "euler", game, a));
  assert.deepEqual(apply(z, "schrodinger", game, 0, 0.5), y(70, 140));
  assert.deepEqual(apply(y(0, 3000), "square"), y(-6000));
  assert.deepEqual(apply(y(0, 1000), "square"), y(-1000));
  assert.deepEqual(apply(y(0), "square"), y(0));
  assert.deepEqual(apply(y(1000), "complex_boost"), y(1000, 500));
});
test("L1 draw boundaries and complete pool", () => {
  assert.deepEqual(
    [0, 0.69999, 0.7, 0.94999, 0.95].map((r) => game.skills[draw(r, 0)].rarity),
    ["N", "N", "R", "R", "SSR"],
  );
  assert.equal(
    new Set(
      [0, 0.7, 0.95].flatMap((r) =>
        Array.from({ length: 21 }, (_, i) => draw(r, i / 21)),
      ),
    ).size,
    25,
  );
});
test("Y2 strategic order and thresholds", () => {
  const z = y(1000);
  assert.deepEqual(apply(apply(z, "swap"), "vertical"), y(0, 1500));
  assert.deepEqual(apply(apply(z, "vertical"), "swap"), y(0));
  assert.deepEqual(apply(z, "reboot"), y(1500));
  assert.deepEqual(apply(y(1000.01), "reboot"), y(1100.01));
  assert.deepEqual(apply(y(99, -200), "sync"), y(94.05, -190));
  assert.deepEqual(apply(y(-100, 200), "cross"), y(-135, 270));
  assert.deepEqual(apply(y(-100, -200), "merge"), y(345));
});
test("M1 M2 market boundaries, just bonus, and fever", () => {
  const m = (ms: number, z = y(1000), end = 600000) => market(z, 0, end, ms);
  assert.equal(m(0, y(0, 1000))?.amount, 60000);
  assert.equal(m(0, y(0, 1000))?.tier, "hit");
  assert.equal(m(0, rotate(y(1000), 60))?.amount, 100000);
  assert.equal(m(0, rotate(y(1000), 60))?.tier, "just");
  assert.equal(m(0, rotate(y(1000), 65))?.tier, "just");
  assert.equal(m(0, rotate(y(1000), 66))?.tier, "hit");
  assert.equal(m(0, rotate(y(1000), 100))?.amount, 20000);
  assert.equal(m(360000, rotate(y(1000), 350))?.amount, 60000);
  assert.deepEqual(m(90000, y(-1000))?.after, y(-2000));
  assert.deepEqual(m(0, y(0))?.after, y(200));
  assert.equal(m(89999)?.index, 0);
  assert.equal(m(90000)?.index, 1);
  assert.equal(m(540000)?.next, null);
  assert.equal(m(540000)?.fever, true);
  assert.equal(m(540000, rotate(y(1000), 60))?.amount, 200000);
  assert.equal(m(540000, rotate(y(1000), 70))?.amount, 120000);
  assert.equal(m(540000, rotate(y(1000), 180))?.amount, 40000);
  assert.equal(m(600000), null);
  assert.equal(m(630000, y(1), 720000)?.target, 60);
});
