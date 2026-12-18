import { test } from "node:test";
import assert from "node:assert/strict";
import { game } from "../src/config/game";
import { encounter, eventBonus } from "../src/lib/game/encounter";
import type { Room } from "../src/lib/game/model";
test("X6 team windows, frozen goal and eligibility", () => {
  const room: Room = {
    id: "test",
    start: 0,
    created: 0,
    status: "RUNNING",
    end: 600000,
    seconds: 600,
    count: 9,
    config: game,
    published: null,
    next: "",
  };
  assert.equal(encounter(room, 59999), undefined);
  const first = encounter(room, 60000)!;
  assert.equal(first.event.target, 3);
  room.encounter = first.event;
  room.encounter.pairs.push({ a: "A", b: "B" });
  room.count = 20;
  assert.equal(encounter(room, 149999)?.event.target, 3);
  assert.equal(encounter(room, 149999)?.paired("A"), true);
  assert.equal(encounter(room, 150000), undefined);
  assert.equal(encounter(room, 240000)?.paired("A"), false);
  assert.equal(encounter(room, 420000)?.event.target, 5);
  assert.equal(encounter({ ...room, end: 509999 }, 420000), undefined);
  assert.equal(encounter({ ...room, count: 1 }, 60000), undefined);
});

test("H92 rewards follow the strongest axis and preserve legacy rooms", () => {
  const r = game.encounter;
  assert.deepEqual(eventBonus({ re: 10000, im: -80000 }, r, true, false), {
    re: 0,
    im: -100000,
  });
  assert.deepEqual(eventBonus({ re: -10, im: 10 }, r, true, true), {
    re: -120000,
    im: 0,
  });
  assert.deepEqual(eventBonus({ re: 0, im: 0 }, r, false, true), {
    re: 20000,
    im: 0,
  });
  assert.deepEqual(
    eventBonus(
      { re: 0, im: -10 },
      { ...r, points: false, pair: 30000 },
      true,
      true,
    ),
    { re: 20000, im: 30000 },
  );
});
