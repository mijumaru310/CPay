import { campaign, reward, shops } from "../../lib/game/campaign";

export const names = ["あおい", "れん", "そら", "はる", "ゆう"];
type Kind = "registration" | "trade" | "bonus";
type Entry = { at: number; kind: Kind; a: number; b: number };
export type Round = {
  id: number;
  events: Entry[];
  shops: string[][];
  end: number | null;
};
export function newRound(id: number): Round {
  // Replayable demo only. The game server must supply secure randomness.
  let seed = id * 1789;
  const deck = shops((max) => {
    seed = (seed * 16807) % 2147483647;
    return seed % max;
  });
  return { id, events: [], shops: deck.slice(0, names.length), end: null };
}
export function snapshot(round: Round, from = 0, to = 600) {
  if (
    !Number.isInteger(from) ||
    !Number.isInteger(to) ||
    from < 0 ||
    from >= to ||
    to > (round.end ?? 600)
  )
    throw Error("集計時刻を確認してください");
  const players = names.map((name, i) => ({
    name,
    shop: round.shops[i],
    balance: 1000,
    rotations: 0,
    bonuses: 1,
    friends: new Set<number>(),
    traded: new Set<number>(),
    contacts: new Set<number>(),
  }));
  let sales = 0;
  for (const { at, kind, a, b } of round.events) {
    if (at >= to) break;
    const seller = players[a],
      buyer = players[b];
    if (kind === "bonus") {
      seller.bonuses--;
      seller.balance += 300;
      continue;
    }
    if (kind === "trade") {
      seller.bonuses--;
      buyer.bonuses++;
      buyer.balance -= 140;
      seller.balance += 140;
      if (at >= from) {
        sales++;
        seller.contacts.add(b);
        buyer.contacts.add(a);
      }
    }
    for (const [i, j] of [
      [a, b],
      [b, a],
    ]) {
      const p = players[i];
      if (kind === "registration") {
        if (reward(kind, p.friends.size, !p.friends.has(j))) p.rotations++;
        p.friends.add(j);
      } else if (p.friends.has(j)) {
        if (reward(kind, p.traded.size, !p.traded.has(j))) p.bonuses++;
        p.traded.add(j);
      }
    }
  }
  return { players, sales };
}

export function record(round: Round, event: Entry): Round {
  const { kind, at, a, b } = event;
  if (
    round.end !== null ||
    !Number.isInteger(at) ||
    at < 0 ||
    at >= 600 ||
    at < (round.events.at(-1)?.at ?? 0)
  )
    throw Error("操作できない時刻です");
  const { players } = snapshot(round);
  if (!players[a] || !players[b] || a === b)
    throw Error("相手を変更してください");
  if (kind === "registration" && players[a].friends.has(b))
    throw Error("登録済みです");
  if (kind !== "registration" && !players[a].bonuses)
    throw Error("REAL BONUS がありません");
  if (kind === "trade") {
    if (players[b].balance < 140) throw Error("購入者の残高が不足しています");
    if (
      [a, b].some(
        (id) =>
          round.events.filter(
            (e) => e.kind === "trade" && (e.a === id || e.b === id),
          ).length >= 15,
      )
    )
      throw Error("取引上限です");
  }
  return { ...round, events: [...round.events, event] };
}
export const limit = campaign.registration.limit;
