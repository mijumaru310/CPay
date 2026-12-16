import { test } from "node:test";
import assert from "node:assert/strict";
import { newRound, record, snapshot } from "../src/app/debug/model";
import { shops } from "../src/lib/game/campaign";

test("60 unique 7-card shops with three common cards", () => {
  const deck = shops((n) => n - 1);
  assert.equal(new Set(deck.map((shop) => shop.join(","))).size, 60);
  for (const shop of deck) {
    assert.equal(new Set(shop).size, 7);
    assert.deepEqual(shop.slice(0, 3), ["ROTATE +60", "REVERSE", "REAL BONUS"]);
  }
});
test("friends get separate capped rewards, both directions count once", () => {
  let r = newRound(1);
  for (let i = 1; i < 5; i++) {
    r = record(r, { a: 0, b: i, at: i, kind: "registration" });
    r = record(r, { a: i, b: 0, at: i, kind: "trade" });
  }
  const before = snapshot(r).players;
  assert.equal(before[0].rotations, 3);
  assert.equal(before[0].bonuses, 8);
  assert.equal(before[4].rotations, 1);
  assert.equal(before[4].bonuses, 1);
  assert.throws(() => record(r, { a: 1, b: 0, at: 5, kind: "registration" }));
  r = record(r, { a: 0, b: 1, at: 6, kind: "trade" });
  assert.equal(snapshot(r).players[0].bonuses, 7);
  assert.equal(snapshot(r).players[1].bonuses, 2);
});
test("no retroactive bonus and no self trade", () => {
  const r = record(newRound(1), { a: 0, b: 1, at: 1, kind: "trade" });
  const registered = record(r, { a: 0, b: 1, at: 2, kind: "registration" });
  assert.equal(snapshot(registered).players[0].bonuses, 0);
  assert.throws(() => record(r, { a: 0, b: 0, at: 3, kind: "trade" }));
});
test("time windows exclude end, retain prior assets, do not leak across games", () => {
  const first = record(newRound(1), { a: 0, b: 1, at: 12, kind: "trade" });
  const r = record(first, { a: 1, b: 0, at: 15, kind: "bonus" });
  assert.equal(snapshot(r, 0, 12).sales, 0);
  assert.equal(snapshot(r, 12, 15).sales, 1);
  assert.equal(snapshot(r, 13, 15).players[1].balance, 860);
  assert.equal(snapshot(r, 13, 16).players[1].balance, 1160);
  assert.equal(snapshot(r, 13, 16).sales, 0);
  assert.throws(() => snapshot(r, 12, 12));
  assert.throws(() => snapshot({ ...r, end: 16 }, 0, 17));
  assert.throws(() =>
    record({ ...r, end: 16 }, { a: 1, b: 0, at: 16, kind: "bonus" }),
  );
  assert.equal(snapshot(newRound(2)).players[1].balance, 1000);
});
