import { test } from "node:test";
import assert from "node:assert/strict";
import { game } from "../src/config/game";
import { encounter } from "../src/lib/game/encounter";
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
