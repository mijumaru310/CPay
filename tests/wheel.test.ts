import test from "node:test";
import assert from "node:assert/strict";
import { brakePlan, limitStake } from "../src/lib/game/wheel-motion";
test("W5 continuous braking to every sector, including late packets", () => {
  for (const remaining of [5000, 3200, 0, -50])
    for (const angle of [0, 175, 1440, 2345.7])
      for (let i = 0; i < 4; i++) {
        const p = brakePlan(angle, i, 4, remaining);
        assert.equal(p.angleAt(0), angle);
        assert.equal((p.end + 90 * i) % 360, 0);
        let speed = 1;
        for (let t = 1; t <= p.duration; t++) {
          const step = p.angleAt(t) - p.angleAt(t - 1);
          assert.ok(step >= 0 && step <= speed + 1e-8);
          speed = step;
        }
        assert.ok(speed < 0.002);
        assert.equal(p.angleAt(p.duration + 1000), p.end);
      }
});
test("W5 stake clipped independently on each axis", () => {
  const balance = { re: 10000, im: 1234 };
  assert.equal(limitStake(["", ""], 0, "200", balance), "100");
  assert.equal(limitStake(["20.51", "4", "", ""], 2, "200", balance), "79.49");
  assert.equal(limitStake(["20.51", "4", "", ""], 3, "100", balance), "8.34");
  assert.equal(
    limitStake(["1000.12"], 0, "1000.12333", { re: 100012, im: 0 }),
    "1000.12",
  );
  assert.equal(limitStake([], 0, "12.34", balance), "12.34");
  assert.equal(limitStake([], 0, "200", { re: -100, im: 0 }), "0");
});

import { game } from "../src/config/game";
import { payout } from "../src/lib/game/wheel";
import { yen } from "../src/lib/complex";
test("W5 rotations and legacy payouts", () => {
  const stake = yen(100, 20);
  assert.deepEqual(payout(game.arcade, yen(100), 3), yen(0, -500));
  assert.deepEqual(
    [0, 1, 2, 3].map((i) => payout(game.arcade, stake, i)),
    [yen(500, 100), yen(-100, 500), yen(-500, -100), yen(100, -500)],
  );
  const older = JSON.parse(JSON.stringify(game.arcade));
  delete older.multiplier;
  assert.deepEqual(payout(older, stake, 2), yen(400, 80));
});
