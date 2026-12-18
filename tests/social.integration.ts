import { action } from "../src/lib/firebase/actions";
import {
  create,
  join,
  state,
  manage,
  token,
  roomRef,
  type Input,
} from "../src/lib/firebase/store";
import { op } from "./room.integration";
import assert from "node:assert/strict";

export async function social() {
  const { id } = await create(op());
  const people = Array.from({ length: 5 }, () => token());
  const [a, b, c] = people;
  for (const pid of people)
    await join(id, pid, { ...op(), nickname: pid.slice(0, 8) });
  const act = (pid: string, kind: string, b: Partial<Input> = {}) =>
    action(id, pid, kind, { ...op(), ...b });
  const get = async (pid: string) => (await state(id, pid)).me!;
  await roomRef(id).update({
    "config.arcade": null,
    "config.version": "0.7.0",
  });
  await manage(id, "start", op());
  await assert.rejects(act(a, "signal", { opponent: b }));
  await assert.rejects(act(a, "wish", { skillId: "__proto__" }));
  await act(a, "wish", { skillId: "reverse" });
  for (const pid of people.slice(1)) {
    const { code } = await act(a, "invite");
    await act(pid, "request", { code });
    await act(a, "approve", { code });
  }
  assert.deepEqual((await get(b)).friends[a].wishes, ["reverse"]);
  await act(a, "wish", { skillId: "reverse" });
  assert.deepEqual((await get(b)).friends[a].wishes, []);
  for (const skillId of ["real_bonus", "reverse", "absolute"])
    await act(a, "wish", { skillId });
  await assert.rejects(act(a, "wish", { skillId: "euler" }));
  assert.equal((await get(b)).friends[a].wishes?.length, 3);
  assert.ok(!(await get(b)).friends[c]);
  await act(a, "signal", { opponent: b });
  const link = (await get(b)).signal!;
  await assert.rejects(act(a, "sync", { opponent: b, challengeId: link.id }));
  await assert.rejects(act(a, "signal", { opponent: c }));
  await assert.rejects(
    action(
      id,
      b,
      "sync",
      { ...op(), opponent: a, challengeId: link.id },
      () => link.until,
    ),
  );
  await act(b, "stopSignal", { opponent: a, challengeId: link.id });
  assert.ok(!(await get(a)).signal);
  for (const pid of people.slice(1, 4)) {
    await act(a, "signal", { opponent: pid });
    const prev = await get(a),
      other = await get(pid);
    const req = { ...op(), opponent: a, challengeId: prev.signal!.id };
    await Promise.all([act(pid, "sync", req), act(pid, "sync", req)]);
    await assert.rejects(act(pid, "sync", { ...req, ...op() }));
    const me = await get(a),
      partner = await get(pid);
    assert.ok([30000, 50000, 70000].includes(me.letter!.amount));
    assert.equal(me.balance.im - prev.balance.im, me.letter!.amount);
    assert.equal(partner.balance.im - other.balance.im, me.letter!.amount);
    assert.equal(me.cards.length, prev.cards.length + 1);
    assert.equal(partner.cards.length, other.cards.length + 1);
    assert.equal(me.draws, 0);
    assert.equal(me.cards.at(-1)?.skill, me.letter!.skill);
    assert.equal(partner.cards.at(-1)?.skill, partner.letter!.skill);
    await assert.rejects(act(pid, "signal", { opponent: a }));
  }
  await assert.rejects(act(a, "signal", { opponent: people[4] }));
  const doc = roomRef(id).collection("players").doc(a);
  await doc.update({
    draws: 10,
    trades: 15,
    battles: 5,
    spins: 11,
    fusions: 2,
    rescues: 1,
    bought: { reverse: 1 },
  });
  await act(a, "bankruptcy", { expectedRevision: (await get(a)).rev });
  const reset = await get(a);
  assert.deepEqual(
    [
      reset.draws,
      reset.trades,
      reset.battles,
      reset.spins,
      reset.fusions,
      reset.rescues,
    ],
    [0, 0, 0, 0, 0, 0],
  );
  assert.deepEqual(reset.bought, {});
  assert.equal(reset.cards.length, 2);
  assert.ok(reset.friends[b].paired);
  await assert.rejects(act(a, "signal", { opponent: b }));
  await act(a, "spin", { stake: 0, index: 0 });
  await act(a, "draw", { axis: "re" });
  const legacy = (await state(id, a)).room.config;
  await roomRef(id).update({
    "config.bankruptcy": {
      limit: legacy.bankruptcy.limit,
      balance: legacy.bankruptcy.balance,
      cards: legacy.bankruptcy.cards,
    },
  });
  await act(a, "bankruptcy", { expectedRevision: (await get(a)).rev });
  assert.equal((await get(a)).draws, 1);
  await manage(id, "finish", op());
  await assert.rejects(act(a, "wish", { skillId: "reverse" }));
  console.log(
    "PASS: private wishes, invite timeout, dual letters, replay, limits, reset and legacy room",
  );
}
