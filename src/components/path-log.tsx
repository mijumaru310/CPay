import { useEffect, useState } from "react";
import type { Player } from "@/lib/game/model";
import { format } from "@/lib/complex";
import { jst } from "@/lib/client";
import { Button } from "./ui/button";
import Plane from "./plane";
export default function PathLog({ p }: { p: Player }) {
  const entries = p.history.slice().reverse();
  const [step, set] = useState<number | null>(null);
  const n = Math.min(step ?? entries.length, entries.length);
  const start = entries[0]?.before ?? p.balance;
  const all = [start, ...entries.map((e) => e.after)];
  const points = all.slice(0, n + 1);
  const [playing, play] = useState(false);
  const length = entries.length;
  function seek(to: number) {
    play(false);
    set(to === length ? null : to);
  }
  useEffect(() => {
    if (!playing) return;
    const timer = window.setTimeout(
      () => {
        if (n + 1 >= length) {
          set(null);
          play(false);
        } else set(n + 1);
      },
      Math.min(900, Math.max(200, 16000 / length)),
    );
    return () => clearTimeout(timer);
  }, [playing, n, length]);
  return (
    <section className="box path-log">
      <h2>残高の軌跡</h2>
      <Plane points={points} scalePoints={all} trail size={400} />
      <p>
        青・開始 {format(start)} → 赤・選択時 {format(points[n])}
      </p>
      {entries.length > 0 && (
        <>
          <div className="flex gap-2">
            <Button
              className="flex-1"
              onClick={() => {
                if (n === length) set(0);
                play(!playing);
              }}
            >
              {playing
                ? "一時停止"
                : n && n !== length
                  ? "続きから再生"
                  : "軌跡を再生"}
            </Button>
            <Button variant="outline" onClick={() => seek(0)}>
              最初へ
            </Button>
            <Button variant="outline" onClick={() => seek(length)}>
              最後へ
            </Button>
          </div>
          <input
            className="w-full"
            aria-label="履歴をたどる"
            type="range"
            min={0}
            max={entries.length}
            value={n}
            onChange={(e) => seek(+e.target.value)}
          />
          <p>
            {n} / {entries.length}　{entries[n - 1]?.text ?? "スタート"}
          </p>
        </>
      )}
      <details className="border-t border-slate-200">
        <summary className="cursor-pointer py-4 font-bold">
          取引履歴（{length}件）
        </summary>
        {!entries.length && "履歴はありません"}
        {p.history.map((e, i) => (
          <button
            key={entries.length - i}
            aria-pressed={entries.length - i === n}
            className="block w-full text-left border-t border-slate-200 py-3 aria-pressed:bg-blue-50"
            onClick={() => seek(length - i)}
          >
            <small>{jst(e.at)}</small>
            <p>{e.text}</p>
            <b>
              {format(e.before)} → {format(e.after)}
            </b>
          </button>
        ))}
      </details>
    </section>
  );
}
