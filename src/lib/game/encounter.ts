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
