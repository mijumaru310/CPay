import { test } from "node:test";
import assert from "node:assert/strict";
import { quizFor, resolveBattle, grade } from "../src/lib/firebase/quiz";
import { sortedCards } from "../src/lib/game/cards";
import { game } from "../src/config/game";
import { yen } from "../src/lib/complex";
test("V2 questions, multi-language coverage, and tie", () => {
  const langs = new Set<string>();
  for (let i = 0; i < 200; i++) {
    const q = quizFor("room", "player", i);
    assert.deepEqual(quizFor("room", "player", i), q);
    for (const question of q.questions) {
      assert.equal(new Set(question.choices).size, 3);
      if (question.lang) langs.add(question.lang);
    }
    const perfect = grade(
      q,
      q.questions.map((x) => x.answer),
    );
    assert.equal(perfect.score, 3);
    assert.deepEqual(
      resolveBattle("1", perfect, 3, "CPU", "im", 10000).delta,
      yen(0),
    );
    assert.throws(() => grade(q, [0, 0, 3]));
  }
  assert.ok(langs.size >= 15);
});
test("V3 sorting does not change item identity", () => {
  const cards = [
    { id: "a", skill: "reverse" as const },
    { id: "b", skill: "double" as const },
    { id: "c", skill: "absolute" as const },
  ];
  for (const [order, expected] of [
    ["入手順", "abc"],
    ["新しい順", "cba"],
    ["名前順", "cba"],
    ["レア度順", "bca"],
  ]) {
    assert.equal(
      sortedCards(cards, order, game)
        .map((c) => c.id)
        .join(""),
      expected,
    );
  }
  assert.equal(cards[0].id, "a");
});

import { market, slotSpin } from "../src/lib/game/rules";
test("W2 slot odds and negative imaginary market", () => {
  assert.deepEqual(
    Array.from({ length: 8 }, (_, i) => slotSpin(i / 8, 5000).delta),
    [-5000, -5000, -5000, 5000, -5000, 5000, 5000, 15000],
  );
  const boosted = structuredClone(game);
  boosted.slot.multipliers[0] = 1;
  assert.equal(slotSpin(0, 5000, boosted).delta, 5000);
  for (const r of [0, 0.99])
    assert.equal(
      market(yen(1000, slotSpin(r, 0).delta / 100), 0, 600000, 0)?.amount,
      60000,
    );
  assert.deepEqual(market(yen(0, -900), 0, 600000, 0)?.after, yen(0, -1100));
});

import { stacks } from "../src/lib/game/cards";
test("W3 grouped cards keep selected IDs and QR cards separate", () => {
  const rows = stacks(
    ["a", "b", "c"].map((id) => ({
      id,
      skill: "reverse" as const,
      code: id === "c" ? "QR" : undefined,
    })),
    "b",
  );
  assert.deepEqual(
    rows.map((g) => [g.card.id, g.count]),
    [
      ["b", 2],
      ["c", 1],
    ],
  );
});

import { simulate } from "../src/lib/game/preview";
test("Y3 simulation preserves balance and shows both chance outcomes", () => {
  const z = yen(1000);
  const next = simulate(
    z,
    [
      { skill: "swap", degrees: 0 },
      { skill: "vertical", degrees: 0 },
    ],
    game,
  );
  assert.deepEqual(next, [{ z: yen(0, 1500), prob: 1 }]);
  assert.deepEqual(simulate(z, [{ skill: "schrodinger", degrees: 0 }], game), [
    { z: yen(1500), prob: 0.5 },
    { z: yen(700), prob: 0.5 },
  ]);
  assert.deepEqual(z, yen(1000));
});

import { shopLabel } from "../src/lib/game/campaign";
import { standings, type Player, type Room } from "../src/lib/game/model";
test("Z3 Z4 shopLabel and standings award metrics", () => {
  const label = shopLabel([
    "rotate_p60",
    "reverse",
    "real_bonus",
    "imaginary_bonus",
    "conjugate",
    "amplifier",
    "complex_boost",
  ]);
  assert.equal(label.title, "倍率ブースト専門店");
  assert.ok(label.summary.includes("虚部補充"));
  const room: Room = {
    id: "r",
    status: "FINISHED",
    count: 1,
    created: 0,
    start: 0,
    end: 600000,
    seconds: 600,
    next: "",
    config: game,
    published: null,
  };
  const player: Player = {
    id: "p1",
    name: "A",
    balance: yen(-300, -400),
    cards: [],
    shop: [],
    bought: {},
    draws: 0,
    trades: 0,
    claims: [0],
    rescues: 0,
    resets: 0,
    rev: 2,
    history: [
      {
        at: 10000,
        before: yen(-300, -400),
        after: yen(-300, -400),
        text: "spin",
        gamble: true,
      },
      {
        at: 5000,
        before: yen(-200, -300),
        after: yen(-300, -400),
        text: "claim",
        marketHit: true,
      },
    ],
    friends: {},
    invite: "",
    request: "",
    requestName: "",
    applied: "",
  };
  const res = standings(room, [player], 0, 600000);
  assert.equal(res.rows[0].distance, 141.42);
  assert.equal(res.rows[0].leap, 139.44);
  assert.equal(standings(room, [player], 6000, 600000).rows[0].distance, 0);
  assert.equal(res.rows[0].marketHits, 1);
  assert.equal(res.rows[0].gambleCount, 1);
});
