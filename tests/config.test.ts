import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { game, validate } from "../src/config/game";
import { ids } from "../src/config/skills";
test("A3 調整表と全価格・レア度・名称・購入上限が一致", () => {
  const table = readFileSync("docs/game-balance.md", "utf8");
  const fmt = (p: { re: number; im: number } | null) =>
    !p
      ? "—"
      : (p.re ? p.re / 100 + "" : "") +
        (p.im ? (p.re ? "＋" : "") + p.im / 100 + "i " : "") +
        "円";
  for (const id of ids) {
    const s = game.skills[id];
    assert.ok(
      table.includes(
        "| " +
          [
            id,
            s.name,
            s.rarity,
            fmt(s.shop),
            s.limit || "—",
            fmt(s.trade),
          ].join(" | ") +
          " |",
      ),
      id,
    );
  }
  const c = structuredClone(game);
  c.shop.common[0] = "reverse";
  assert.throws(() => validate(c));
  const d = structuredClone(game);
  d.skills.reverse.trade.im = -1;
  assert.throws(() => validate(d));
  const e = structuredClone(game);
  e.draw.weights.SSR = 4;
  assert.throws(() => validate(e));
});
