import { useState } from "react";
import type { Player } from "@/lib/game/model";
import { format } from "@/lib/complex";
import { jst } from "@/lib/client";
import Plane from "./plane";
export default function PathLog({ p }: { p: Player }) {
  const entries = p.history.slice().reverse();
  const [step, set] = useState<number | null>(null);
  const n = Math.min(step ?? entries.length, entries.length);
  const start = entries[0]?.before ?? p.balance;
  const points = [start, ...entries.slice(0, n).map((e) => e.after)];
  return (
    <section className="box">
      <h2>残高の軌跡</h2>
      <Plane points={points} trail size={240} />
      <p>
        青・開始 {format(start)} → 赤・選択時 {format(points[n])}
      </p>
      {entries.length > 0 && (
        <>
          <input
            className="w-full"
            aria-label="履歴をたどる"
            type="range"
            min={0}
            max={entries.length}
            value={n}
            onChange={(e) =>
              set(+e.target.value === entries.length ? null : +e.target.value)
            }
          />
          <p>
            {n} / {entries.length}　{entries[n - 1]?.text ?? "スタート"}
          </p>
        </>
      )}
      <h2>取引履歴</h2>
      {!entries.length && "履歴はありません"}
      {p.history.map((e, i) => (
        <button
          key={entries.length - i}
          aria-pressed={entries.length - i === n}
          className="block w-full text-left border-t border-slate-200 py-3 aria-pressed:bg-blue-50"
          onClick={() => set(i === 0 ? null : entries.length - i)}
        >
          <small>{jst(e.at)}</small>
          <p>{e.text}</p>
          <b>
            {format(e.before)} → {format(e.after)}
          </b>
        </button>
      ))}
    </section>
  );
}
