import type { Config } from "@/config/game";
import type { Skill } from "@/config/skills";
import type { Balance } from "@/lib/complex";
import { apply } from "./rules";

export type Move = { skill: Skill; degrees: number };
export function simulate(z: Balance, moves: Move[], c: Config) {
  let paths = [{ z, prob: 1 }];
  for (const move of moves) {
    const chance = c.effects.schrodinger.chance;
    const rolls =
      move.skill === "schrodinger"
        ? [
            { r: 0, p: chance },
            { r: chance, p: 1 - chance },
          ]
        : [{ r: 0, p: 1 }];
    paths = paths.flatMap((path) =>
      rolls
        .filter((x) => x.p > 0)
        .map(({ r, p }) => ({
          z: apply(path.z, move.skill, c, move.degrees, r),
          prob: path.prob * p,
        })),
    );
  }
  return paths;
}
