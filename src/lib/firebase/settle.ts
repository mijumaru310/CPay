import type { Player, Room } from "../game/model";
import { randomInt } from "node:crypto";
import { total, phase } from "../game/wheel";
import { add, format, scale } from "../complex";
import { grade, quizFor, resolveBattle } from "./quiz";
import type { DocumentReference, Transaction } from "firebase-admin/firestore";

export function finishDuel(
  room: Room,
  a: Player,
  b: Player,
  at: number,
  cancel = false,
) {
  const m = a.live!,
    n = b.live!;
  if (!m || m.id !== n?.id || m.other !== b.id || n.other !== a.id)
    throw Error("対戦情報が一致しません");
  const quiz = quizFor(room.id, m.id, 0);
  const scores = [m, n].map((v) =>
    v.answers ? grade(quiz, v.answers) : { score: 0, review: [] },
  );
  for (const [i, p] of [a, b].entries()) {
    const v = p.live!;
    const before = p.balance;
    let text = "試合終了のため対戦を中止しました";
    if (!cancel) {
      const r = resolveBattle(
        m.id,
        scores[i],
        scores[1 - i].score,
        v.name,
        m.axis,
        m.stake,
      );
      p.balance = add(before, r.delta);
      p.lastBattle = r;
      p.duelResult = r.id;
      p.battles = (p.battles ?? 0) + 1;
      text =
        v.name +
        "さんと対戦　" +
        r.score +
        "対" +
        r.opponent +
        "　" +
        format(r.delta) +
        (v.answers ? "" : "（未提出）");
    }
    p.history.unshift({ before, after: p.balance, at, text, gamble: !cancel });
    p.rev++;
    delete p.live;
  }
  delete room.deadlines![m.id];
}
export function due(r: Room, now: number) {
  if (Object.values(r.deadlines ?? {}).some((t) => t <= now)) return true;
  if (!r.config.arcade) return false;
  const t = phase(r, now);
  return t.valid && now >= t.draw && r.wheel?.round !== t.index;
}
export function settle(
  tx: Transaction,
  ref: DocumentReference,
  r: Room,
  all: Player[],
  now: number,
  ending = false,
) {
  const at = Math.min(now, r.end - 1);
  for (const p of all) {
    const v = p.live;
    if (v && (ending || now >= v.until)) {
      const q = all.find((x) => x.id === v.other)!;
      finishDuel(r, p, q, Math.min(at, v.until), now < v.until);
      tx.create(ref.collection("transactions").doc(), {
        kind: "duelTimeout",
        at: Math.min(at, v.until),
        actorIds: [p.id, q.id],
        changes: [p.history[0], q.history[0]],
      });
      for (const x of [p, q]) tx.set(ref.collection("players").doc(x.id), x);
    }
  }

  const w = r.wheel,
    deadline = r.deadlines?.wheel;
  if (w && deadline && (ending || now >= deadline)) {
    const labels = r.config.arcade.labels;
    const winner = now >= deadline ? randomInt(labels.length) : null;
    for (const bet of w.bets) {
      const p = all.find((x) => x.name === bet.name)!;
      const amount =
        winner === null
          ? total(bet.stakes)
          : scale(bet.stakes[winner], labels.length);
      const before = p.balance;
      p.balance = add(before, amount);
      const text =
        "ルーレット 第" +
        (w.round + 1) +
        "回　" +
        (winner === null
          ? "中断・返金"
          : labels[winner] + (amount.re || amount.im ? " 的中！" : " はずれ")) +
        "　" +
        format(amount);
      p.history.unshift({ before, after: p.balance, at, text });
      p.rev++;
      tx.set(ref.collection("players").doc(p.id), p);
    }
    delete r.deadlines!.wheel;
    if (winner !== null)
      tx.update(ref, {
        "wheel.winner": winner,
        lastWheel: { round: w.round, winner },
      });
    tx.create(ref.collection("transactions").doc(), {
      at,
      kind: "wheel",
      round: w.round,
      winner,
      actorIds: all
        .filter((p) => w.bets.some((b) => b.name === p.name))
        .map((p) => p.id),
    });
  }
  if (!ending && r.config.arcade) {
    const t = phase(r, now);
    if (t.valid && now >= t.draw && r.wheel?.round !== t.index) {
      const winner = randomInt(r.config.arcade.labels.length);
      tx.update(ref, {
        wheel: { round: t.index, bets: [], winner },
        lastWheel: { round: t.index, winner },
      });
    }
  }
  tx.update(ref, { deadlines: r.deadlines ?? {} });
}
export async function flush(ref: DocumentReference, r: Room, now: number) {
  if (r.status !== "RUNNING" || !due(r, now) || now >= r.end) return false;
  await ref.firestore.runTransaction(async (tx) => {
    const room = (await tx.get(ref)).data() as Room;
    if (
      !room ||
      room.deleting ||
      room.status !== "RUNNING" ||
      !due(room, now) ||
      now >= room.end
    )
      return;
    const all = (await tx.get(ref.collection("players"))).docs.map(
      (d) => d.data() as Player,
    );
    settle(tx, ref, room, all, now);
  });
  return true;
}
