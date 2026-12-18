import { type Balance, cents } from "../complex";
import type { Room } from "./model";
export function encounter(room: Room, now: number) {
  const rules = room.config.encounter;
  if (
    !rules ||
    !room.config.arcade ||
    room.status !== "RUNNING" ||
    room.count < 2
  )
    return;
  const first = room.start + rules.delay;
  if (now < first) return;
  const index = Math.floor((now - first) / rules.period);
  const until = first + index * rules.period + rules.duration;
  if (now >= until || until > room.end) return;
  const event =
    room.encounter?.index === index
      ? room.encounter
      : { index, target: Math.ceil(room.count / rules.perTeam), pairs: [] };
  return {
    event,
    until,
    paired: (name: string) =>
      event.pairs.some((p) => p.a === name || p.b === name),
  };
}

export function eventBonus(
  balance: Balance,
  rules: Room["config"]["encounter"],
  pair: boolean,
  group: boolean,
) {
  const personal = pair ? rules.pair : 0;
  const team = group ? rules.group : 0;
  if (!rules.points) return cents(team, personal);
  const total = personal + team;
  return Math.abs(balance.re) >= Math.abs(balance.im)
    ? cents(balance.re < 0 ? -total : total)
    : cents(0, balance.im < 0 ? -total : total);
}
