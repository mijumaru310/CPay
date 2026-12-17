"use client";
import { useState } from "react";
import { format, shortage, cents } from "@/lib/complex";
import { phase, total } from "@/lib/game/wheel";
import type { View } from "@/lib/game/model";
import { Button } from "./ui/button";
const colors = ["#ba2747", "#154f9c", "#087060", "#73349b"];
function units(raw: string) {
  if (!/^\d*(?:\.\d{0,2})?$/.test(raw) || raw === ".") return NaN;
  const [whole, fraction = ""] = raw.split(".");
  return Number(whole + fraction.padEnd(2, "0"));
}
type Props = {
  view: View;
  now: number;
  send: (kind: string, body: object) => Promise<void>;
};
export default function Wheel(props: Props) {
  const t = phase(props.view.room, props.now);
  return <Round key={t.index} {...props} />;
}
function Round({ view, now, send }: Props) {
  const r = view.room,
    a = r.config.arcade,
    t = phase(r, now),
    labels = a.labels;
  const [inputs, set] = useState<string[]>(() =>
    Array(labels.length * 2).fill(""),
  );
  const bets = r.wheel?.round === t.index ? r.wheel.bets : [];
  const result = r.wheel?.round === t.index ? r.wheel.winner : undefined;
  const spinning = t.valid && !t.open && result === undefined;
  const timeout = t.open ? t.close : now < t.draw ? t.draw : t.end;
  const left = Math.max(0, Math.ceil((timeout - now) / 1000));
  const rotation =
    result !== undefined
      ? 3600 - result * 90
      : spinning
        ? Math.min(1, (now - t.close) / (t.draw - t.close)) * 2880
        : 0;
  const values = inputs.map(units);
  const valid = values.every(Number.isSafeInteger);
  const stakes = labels.map((_, i) =>
    valid ? cents(values[i * 2], values[i * 2 + 1]) : cents(0),
  );
  let reason = "",
    sum = cents(0);
  try {
    sum = total(stakes);
    reason = !valid
      ? "小数第2位までで入力してください"
      : sum.re || sum.im
        ? shortage(view.me!.balance, sum)
        : "掛け金を入力してください";
  } catch {
    reason = "数値の範囲を超えています";
  }
  return (
    <section className="box">
      <h2>みんなのルーレット</h2>
      <p>
        毎分、最初の{a.close / 1000}秒に受付。どの目も確率1/{labels.length}
        、的中した目に賭けた実部・虚部をそれぞれ{labels.length}
        倍で払い戻します。
      </p>
      {r.lastWheel && (
        <p>
          第{r.lastWheel.round + 1}回の結果　<b>{labels[r.lastWheel.winner]}</b>
        </p>
      )}
      {!t.valid ? (
        <p>残り時間が短いため、新しい回はありません。</p>
      ) : (
        <>
          <div className="rounded-2xl bg-slate-950 p-4 text-center text-white">
            <strong aria-live="polite">
              第{t.index + 1}回 ・{" "}
              {t.open
                ? "受付中"
                : result !== undefined
                  ? "当選 " + labels[result]
                  : now < t.draw
                    ? "回転中"
                    : "抽選結果を同期中"}
              　{left}秒
            </strong>
            <div className="relative mx-auto mt-3 w-40 h-40">
              <div
                className="wheel-disc"
                data-spinning={spinning}
                style={{
                  background:
                    "conic-gradient(from -45deg," +
                    colors
                      .map(
                        (c, i) =>
                          c + " " + i * 90 + "deg " + (i + 1) * 90 + "deg",
                      )
                      .join(",") +
                    ")",
                  transform: "rotate(" + rotation + "deg)",
                }}
              >
                {labels.map((v, i) => (
                  <b
                    key={v}
                    style={{
                      transform:
                        "rotate(" +
                        i * 90 +
                        "deg) translateY(-52px) rotate(" +
                        (-i * 90 + (result ?? 0) * 90) +
                        "deg)",
                    }}
                  >
                    {v}
                  </b>
                ))}
              </div>
              <span className="absolute -top-3 left-1/2 -translate-x-1/2 text-amber-300 text-2xl">
                ▼
              </span>
            </div>
          </div>
          {t.open && (
            <>
              <p>
                複数の目に同時に賭けられます。空欄は0円。名前・掛け先・金額は全員に表示されます。
              </p>
              <div className="grid grid-cols-[3rem_1fr_1fr] gap-2 items-center">
                <span>目</span>
                <b>実部（円）</b>
                <b>虚部（i円）</b>
                {labels.flatMap((label, i) => [
                  <strong
                    key={label}
                    className="rounded-lg text-white py-2 text-center"
                    style={{ background: colors[i] }}
                  >
                    {label}
                  </strong>,
                  ...["実部", "虚部"].map((axis, j) => {
                    const k = i * 2 + j;
                    return (
                      <input
                        key={label + axis}
                        className="w-full min-w-0"
                        type="text"
                        inputMode="decimal"
                        aria-label={label + "の" + axis}
                        placeholder="0"
                        value={inputs[k]}
                        onChange={(e) => {
                          const next = inputs.slice();
                          next[k] = e.target.value;
                          set(next);
                        }}
                      />
                    );
                  }),
                ])}
              </div>
              <Button
                className="w-full"
                disabled={!!reason}
                onClick={() => {
                  void send("bet", { index: t.index, stakes });
                  set(inputs.map(() => ""));
                }}
              >
                {reason || format(sum) + "を賭ける"}
              </Button>
            </>
          )}
          <h3>みんなの掛け先 ・ {bets.length}人</h3>
          {labels.map((label, i) => (
            <div
              className="border-l-4 pl-3"
              key={label}
              style={{ borderColor: colors[i] }}
            >
              <b>{label}</b>
              {bets.map((x) => {
                const s = x.stakes[i];
                return s.re || s.im ? (
                  <p key={x.name}>
                    {x.name}さん　{format(s)}
                  </p>
                ) : null;
              })}
            </div>
          ))}
        </>
      )}
    </section>
  );
}
