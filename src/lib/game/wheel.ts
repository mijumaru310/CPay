import type { Room } from "./model";
import { scale, rotate, add, cents, type Balance } from "../complex";
export function phase(room: Room, now: number) {
  const a = room.config.arcade;
  const index = Math.floor((now - room.start) / a.round);
  const start = room.start + index * a.round;
  const valid = index >= 0 && start + a.round <= room.end;
  return {
    index,
    start,
    valid,
    open: valid && now < start + a.close,
    draw: start + a.draw,
    close: start + a.close,
    end: start + a.round,
  };
}
export function total(stakes: Balance[]) {
  return stakes.reduce(add, cents(0));
}

export function payout(
  a: Room["config"]["arcade"],
  stake: Balance,
  index: number,
) {
  // Rooms created before v0.8.1 pay in the original axes.
  return a.multiplier
    ? rotate(scale(stake, a.multiplier), index * 90)
    : scale(stake, a.labels.length);
}
