import assert from "node:assert/strict";
import { action } from "../src/lib/firebase/actions";
import {
  create,
  join,
  manage,
  state,
  roomRef,
  token,
  type Input,
} from "../src/lib/firebase/store";
import { op } from "./room.integration";
import { quizFor } from "../src/lib/firebase/quiz";
import { game } from "../src/config/game";
import { yen } from "../src/lib/complex";
export async function playgrounds() {
  assert.equal(process.env.FIRESTORE_EMULATOR_HOST, "127.0.0.1:8196");
  const { id } = await create(op()),
    a = token(),
    b = token();
  await join(id, a, { ...op(), nickname: "A" });
  await join(id, b, { ...op(), nickname: "B" });
  await roomRef(id).update({
    "config.arcade": null,
    "config.version": "0.7.0",
  });
  await manage(id, "start", op());
  const read = async (p = a) => (await state(id, p)).me!;
  const act = (p: string, k: string, v: Partial<Input> = {}) =>
    action(id, p, k, { ...op(), ...v });
  const visitor = token();
  await join(id, visitor, { ...op(), nickname: "slot" });
  const free = { ...op(), index: 0, stake: 0 };
  await assert.rejects(act(visitor, "spin", { index: 0, stake: 5000 }));
  const spin = await act(visitor, "spin", free);
  assert.deepEqual(await act(visitor, "spin", free), spin);
  await assert.rejects(act(visitor, "spin", { index: 0, stake: 0 }));
  assert.ok(game.slot.free.includes((await read(visitor)).balance.im));
  await assert.rejects(act(visitor, "spin", { index: 1, stake: 100000 }));
  await roomRef(id)
    .collection("players")
    .doc(visitor)
    .update({ balance: yen(1000, 2000) });
  for (let index = 1; index <= game.slot.limit; index++)
    await act(visitor, "spin", { index, stake: index === 1 ? 100000 : 5000 });
  await assert.rejects(
    act(visitor, "spin", { index: game.slot.limit + 1, stake: 5000 }),
    /上限/,
  );
  const q = quizFor(id, a, 0),
    correct = q.questions.map((x) => x.answer);
  assert.equal(
    JSON.stringify((await state(id, a)).quiz).includes("answer"),
    false,
  );
  const ask = {
    quizId: q.id,
    answers: correct,
    axis: "re",
    stake: 20000,
    opponent: b,
  };
  await assert.rejects(act(a, "battleSolo", { ...ask, stake: 50000 }));
  await assert.rejects(act(a, "battleInvite", ask));
  const friend = await act(a, "invite");
  await act(b, "request", { code: friend.code });
  await act(a, "approve", { code: friend.code });
  const material = (await read()).cards.map((x) => x.id);
  await assert.rejects(
    act(a, "fuse", { materials: [material[0], material[0]] }),
  );
  const sale = await act(a, "list", { itemId: material[0] });
  const fusion = { ...op(), materials: material.slice(0, 2) };
  await assert.rejects(act(a, "fuse", fusion));
  await act(a, "cancel", { code: sale.code });
  const result = await act(a, "fuse", fusion);
  assert.equal(game.skills[result.acquired!].rarity, "R");
  assert.deepEqual(await act(a, "fuse", fusion), result);
  await act(a, "fuse", { materials: material.slice(2, 4) });
  await assert.rejects(
    act(a, "fuse", { materials: material.slice(0, 2) }),
    /上限/,
  );
  await act(a, "battleInvite", ask);
  const invite = (await read(b)).challenge!;
  assert.equal(JSON.stringify(invite).includes("answers"), false);
  const decline = { challengeId: invite.id };
  await assert.rejects(
    action(
      id,
      b,
      "battleAccept",
      { ...op(), ...ask, ...decline },
      () => invite.until,
    ),
  );
  await act(b, "battleCancel", decline);
  assert.equal((await read()).balance.re, 100000);
  await act(a, "battleInvite", ask);
  const reply = {
    ...ask,
    answers: correct.map((i) => (i + 1) % 3),
    challengeId: (await read()).challenge!.id,
    stake: 50000,
  };
  await assert.rejects(act(a, "battleAccept", reply));
  const attempts = await Promise.allSettled([
    act(b, "battleAccept", reply),
    act(b, "battleAccept", reply),
  ]);
  assert.equal(attempts.filter((x) => x.status === "fulfilled").length, 1);
  assert.deepEqual((await read(a)).balance, yen(1200));
  assert.deepEqual((await read(b)).balance, yen(800));
  assert.equal((await read(a)).trades, 0);
  await roomRef(id)
    .collection("players")
    .doc(a)
    .update({ balance: yen(0, 3000) });
  for (let i = 1; i < 5; i++) {
    const quiz = quizFor(id, a, i);
    const body = {
      ...op(),
      axis: "im",
      stake: 50000,
      answers: quiz.questions.map((x) => x.answer),
      quizId: quiz.id,
    };
    const r = await act(a, "battleSolo", body);
    assert.deepEqual(await act(a, "battleSolo", body), r);
  }
  assert.equal((await read()).battles, 5);
  await assert.rejects(act(a, "battleSolo", ask), /上限/);
  console.log(
    "PASS: fusion, 20% limit, expiry, invitation privacy, race, both axes, 5 rounds",
  );
}
