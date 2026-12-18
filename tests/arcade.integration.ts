import { quizFor } from "../src/lib/firebase/quiz";
import assert from "node:assert/strict";
import { action } from "../src/lib/firebase/actions";
import {
  create,
  manage,
  token,
  roomRef,
  state,
  join,
  type Input,
} from "../src/lib/firebase/store";
import { op } from "./room.integration";
import { flush } from "../src/lib/firebase/settle";
export async function arcade() {
  const { id } = await create(op()),
    a = token(),
    b = token(),
    c = token();
  for (const pid of [a, b, c])
    await join(id, pid, { ...op(), nickname: pid.slice(0, 5) });
  await manage(id, "start", op());
  const act = (pid: string, kind: string, input: Partial<Input> = {}) =>
    action(id, pid, kind, { ...op(), ...input });
  const get = async (pid: string) => (await state(id, pid)).me!;
  await assert.rejects(act(a, "invite"));
  const gift = await act(a, "gift");
  await act(b, "takeGift", { code: gift.code });
  await assert.rejects(act(b, "takeGift", { code: gift.code }));
  assert.equal((await get(a)).cards.length, 4);
  const poor = await act(a, "duel", { axis: "im", stake: 5000 });
  await assert.rejects(act(c, "joinDuel", { code: poor.code }), /残高/);
  assert.equal((await get(a)).live, undefined);
  await act(a, "cancel", { code: poor.code });
  const duel = await act(a, "duel", { axis: "re", stake: 10000 });
  const results = await Promise.allSettled(
    [b, c].map((pid) => act(pid, "joinDuel", { code: duel.code })),
  );
  assert.equal(results.filter((x) => x.status === "fulfilled").length, 1);
  const live = (await get(a)).live!,
    q = live.other;
  assert.deepEqual((await get(q)).live?.quiz, live.quiz);
  assert.equal(live.until - (await get(a)).history[0].at, 30000);
  await Promise.all(
    [a, q].map((pid) =>
      act(pid, "answer", { challengeId: live.id, answers: [0, 1, 2] }),
    ),
  );
  assert.equal((await get(a)).lastBattle?.id, live.id);
  assert.equal((await get(q)).lastBattle?.id, live.id);
  const second = await act(a, "duel", { axis: "re", stake: 5000 });
  await act(b, "joinDuel", { code: second.code });
  const v = (await get(a)).live!;
  const answers = quizFor(id, v.id, 0).questions.map((x) => x.answer);
  const partial = {
    challengeId: v.id,
    answers: [-1, answers[1], -1],
    index: 2,
  };
  await act(b, "draft", partial);
  await assert.rejects(act(b, "draft", { ...partial, index: 1 }));
  await assert.rejects(
    act(b, "draft", { ...partial, index: 3, answers: [-2, -1, -1] }),
  );
  await act(a, "answer", { challengeId: v.id, answers });
  await flush(roomRef(id), (await state(id, a)).room, v.until);
  assert.equal((await get(b)).lastBattle?.score, 1);
  assert.equal((await get(a)).lastBattle?.delta.re, 25000);
  assert.equal((await get(b)).lastBattle?.delta.re, -5000);
  assert.equal((await get(a)).battles, 2);
  console.log("PASS W2 shared quiz, one scan, gifts, concurrency and timeout");

  const sale = await act(a, "publishCard", {
    itemId: (await get(a)).cards[0].id,
  });
  assert.equal((await state(id, b)).room.listings?.length, 1);
  const saleResults = await Promise.allSettled(
    [b, c].map((pid) => act(pid, "buy", { code: sale.code })),
  );
  assert.equal(saleResults.filter((x) => x.status === "fulfilled").length, 1);
  const sold = (await get(a)).history[0];
  assert.equal(sold.after.re - sold.before.re, 4000);
  assert.equal((await state(id, b)).room.listings?.length, 0);
  const direct = await act(a, "list", { itemId: (await get(a)).cards[0].id });
  await act(b, "buy", { code: direct.code });
  const bought = (await get(b)).history[0];
  assert.equal(bought.before.re - bought.after.re, 3325);
  assert.ok(bought.text.includes(a.slice(0, 5)));
  const cancel = await act(a, "publishCard", {
    itemId: (await get(a)).cards[0].id,
  });
  await act(a, "cancel", { code: cancel.code });
  await assert.rejects(act(b, "buy", { code: cancel.code }));
  console.log("PASS W3 contention, 20% commission, 5% cashback, cancellation");

  const roomBefore = (await state(id, a)).room;
  const at = roomBefore.start + roomBefore.config.encounter.delay;
  await roomRef(id)
    .collection("players")
    .doc(a)
    .update({ balance: { re: 10000, im: -80000 } });
  const beforeGroup = (await get(c)).balance.re;
  const pairAt = (time: number) =>
    action(id, b, "takeGift", { ...op(), code: gift.code }, () => time);
  const races = await Promise.allSettled([pairAt(at), pairAt(at)]);
  assert.equal(races.filter((x) => x.status === "fulfilled").length, 1);
  assert.equal((await get(c)).balance.re, beforeGroup + 20000);
  assert.deepEqual((await get(a)).balance, { re: 10000, im: -200000 });
  await assert.rejects(pairAt(at + 90000));
  await pairAt(at + 180000);
  assert.equal((await get(c)).balance.re, beforeGroup + 40000);
  console.log("PASS X5 X6 partial scoring, team reward, duplicate, next round");
  await manage(id, "finish", op());
  const game = await create(op());
  for (const pid of [a, b])
    await join(game.id, pid, { ...op(), nickname: pid.slice(0, 5) });
  await manage(game.id, "start", op());
  await action(game.id, a, "spin", { ...op(), index: 0, stake: 0 });
  const room = (await state(game.id, a)).room;
  const stakes = [
    { re: 30000, im: 10000 },
    { re: 1000, im: 0 },
    { re: 0, im: 0 },
    { re: 5000, im: 5000 },
  ];
  const bet = { ...op(), index: 0, stakes };
  const betAt = (ms: number, input = bet) =>
    action(game.id, a, "bet", input, () => room.start + ms);
  const initial = (await state(game.id, a)).me!.balance;

  await assert.rejects(
    betAt(1, { ...bet, stakes: [{ re: -1, im: 0 }, ...stakes.slice(1)] }),
  );
  await betAt(44499);
  await betAt(44499);
  const open = (await state(game.id, b)).room;
  assert.deepEqual(open.wheel?.bets, [{ name: a.slice(0, 5), stakes }]);
  assert.equal(open.landing, undefined);
  const prepare = () => flush(roomRef(game.id), open, room.start + 45000);
  await Promise.all([prepare(), prepare()]);
  await assert.rejects(betAt(45000, { ...bet, ...op() }));
  await assert.rejects(betAt(44999, { ...bet, ...op() }));
  const prepared = (await state(game.id, b)).room;
  assert.equal(prepared.landing?.round, 0);
  assert.equal(prepared.wheel?.winner, undefined);
  assert.equal((await state(game.id, a)).me!.history.length, 2);
  const close = () => flush(roomRef(game.id), prepared, room.start + 50000);
  await Promise.all([close(), close()]);
  const settled = await state(game.id, a),
    win = settled.room.wheel!.winner!;
  assert.equal(win, prepared.landing!.winner);
  assert.equal(settled.room.config.arcade.multiplier, 5);
  const { re, im } = stakes[win];
  assert.deepEqual(settled.me!.balance, {
    re: initial.re - 36000 + 5 * [re, -im, -re, im][win],
    im: initial.im - 15000 + 5 * [im, re, -im, -re][win],
  });
  assert.equal(settled.me!.history.length, 3);
  const ssr = await create(op());
  await roomRef(ssr.id).update({
    "config.draw.weights": { N: 0, R: 0, SSR: 100 },
  });
  await join(ssr.id, c, { ...op(), nickname: "SSR試験" });
  await manage(ssr.id, "start", op());
  await action(ssr.id, c, "draw", { ...op(), axis: "re" });
  assert.equal(
    (await state(ssr.id, c)).me!.history[0].notice,
    "SSRを当てました",
  );
  await manage(ssr.id, "finish", op());
  const refund = await create(op());
  await join(refund.id, a, { ...op(), nickname: "返金" });
  await manage(refund.id, "start", op());
  await action(refund.id, a, "bet", {
    ...op(),
    index: 0,
    stakes: [
      { re: 100000, im: 0 },
      ...stakes.slice(1).map(() => ({ re: 0, im: 0 })),
    ],
  });
  assert.equal((await state(refund.id, a)).me!.balance.re, 0);
  await manage(refund.id, "finish", op());
  assert.equal((await state(refund.id, a)).me!.balance.re, 100000);
  await manage(game.id, "finish", op());
  console.log(
    "PASS W4 shared round, mixed stakes, cutoff, replay, atomic payout",
  );
}
