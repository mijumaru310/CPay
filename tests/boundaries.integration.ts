import assert from "node:assert/strict";
import {
  create,
  join,
  manage,
  state,
  token,
  roomRef,
  type Input,
} from "../src/lib/firebase/store";
import { action } from "../src/lib/firebase/actions";
import { op } from "./room.integration";
import { game } from "../src/config/game";
import { ids } from "../src/config/skills";
import { yen } from "../src/lib/complex";
import { standings } from "../src/lib/game/model";
export async function boundaries() {
  assert.equal(process.env.FIRESTORE_EMULATOR_HOST, "127.0.0.1:8196");
  const { id } = await create(op());
  const people = Array.from({ length: 40 }, () => token());
  for (const [i, p] of people.entries())
    await join(id, p, { ...op(), nickname: "参加者" + i });
  await manage(id, "start", op());
  const all = (await state(id, people[0], true)).players!;
  assert.equal(new Set(all.map((p) => p.shop.join())).size, 40);
  const started = performance.now();
  await Promise.all(
    people.map((p) => action(id, p, "claim", { ...op(), index: 0 })),
  );
  console.log(
    "PASS: 40 concurrent claims in",
    Math.round(performance.now() - started),
    "ms",
  );
  for (const p of all) {
    const current = (await state(id, p.id)).me!;
    assert.equal(current.balance.re, 120000);
    assert.equal(current.claims.length, 1);
  }
  const [a, b] = people;
  const ref = roomRef(id),
    player = ref.collection("players").doc(a);
  const act = (kind: string, params: Partial<Input> = {}) =>
    action(id, a, kind, { ...op(), ...params });
  const me = async () => (await state(id, a)).me!;
  const original = await me();
  await assert.rejects(
    act("shop", {
      skillId: ids.find(
        (i) => game.skills[i].shop && !original.shop.includes(i),
      ),
    }),
  );
  for (const skillId of ids) {
    const s = game.skills[skillId];
    if (!s.shop) continue;
    await player.update({
      shop: [skillId],
      bought: { [skillId]: s.limit - 1 },
      balance: yen(500, 500),
    });
    await act("shop", { skillId });
    await assert.rejects(act("shop", { skillId }));
  }
  await player.update({ balance: yen(500, 500) });
  for (let i = 0; i < 10; i++) await act("draw", { axis: i % 2 ? "re" : "im" });
  assert.equal((await me()).draws, 10);
  await assert.rejects(act("draw", { axis: "re" }));
  for (const [re, im] of [
    [-1, 0],
    [0, -1],
    [-1, -1],
    [1, -1],
    [0, 0],
  ]) {
    await player.update({ balance: yen(re, im), rescues: 0 });
    const n = (await me()).cards.length;
    if (re > 0 || (!re && !im)) await assert.rejects(act("emergency"));
    else {
      await act("emergency");
      assert.equal((await me()).cards.length, n);
    }
  }
  const itemId = (await me()).cards[0].id;
  const { code } = await act("list", { itemId });
  await assert.rejects(action(id, b, "request", { ...op(), code }));
  await act("cancel", { code });
  await assert.rejects(action(id, b, "buy", { ...op(), code }));
  await act("use", { itemId });
  const before = await me();
  await act("list", { itemId: before.cards[0].id });
  await assert.rejects(act("bankruptcy", { expectedRevision: before.rev }));
  const clean = await me();
  const reset = { ...op(), expectedRevision: clean.rev };
  const result = await act("bankruptcy", reset);
  assert.deepEqual(await act("bankruptcy", reset), result);
  assert.deepEqual((await me()).shop, clean.shop);
  const next = await manage(id, "restart", op());
  assert.equal((await manage(id, "restart", op())).id, next.id);
  const waiting = await state(next.id, a, true);
  assert.equal(waiting.players!.length, 40);
  for (const p of waiting.players!) {
    assert.ok(
      !p.rev &&
        !p.resets &&
        !p.trades &&
        !p.history.length &&
        !p.draws &&
        !p.claims.length,
    );
    assert.equal(p.cards.length, 3);
    assert.deepEqual(p.balance, game.initial);
  }
  await assert.rejects(act("invite"));
  const ended = await state(id, a, true);
  const { room, players } = ended;
  const event = players!.find((p) => p.id === a)!.history[0];
  assert.deepEqual(
    standings(room, players!, event.at, room.end).rows.find(
      (p) => p.name === "参加者0",
    )!.balance,
    event.after,
  );
  assert.throws(() => standings(room, players!, room.end, room.end));
  assert.throws(() => standings(room, players!, room.start - 1, room.end));
  console.log(
    "PASS: 40-player restart, 12 shop caps, axes, emergency, stale revision, QR cancellation, intervals",
  );
}
