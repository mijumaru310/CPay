"use client";
import { brakePlan, units, limitStake } from "@/lib/game/wheel-motion";
import { useRef, useEffect, useState } from "react";
import { format, shortage, cents } from "@/lib/complex";
import { payout, phase, total } from "@/lib/game/wheel";
import type { View } from "@/lib/game/model";
import { Button } from "./ui/button";
const colors = ["#ba2747", "#154f9c", "#087060", "#73349b"];
const sectors = [1, 0, 3, 2];
function Disc({
  active,
  landing,
  result,
  remaining,
  labels,
}: {
  active: boolean;
  landing?: number;
  result?: number;
  remaining: number;
  labels: string[];
}) {
  const disc = useRef<HTMLDivElement>(null);
  const target = useRef({ landing, remaining });
  const [stopped, stop] = useState(result !== undefined);
  useEffect(() => {
    target.current = { landing, remaining };
  }, [landing, remaining]);
  useEffect(() => {
    const el = disc.current;
    if (!active || !el || stopped) return;
    const reduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    const start = performance.now();
    let plan: ReturnType<typeof brakePlan> | undefined,
      braking = 0,
      frame = 0;
    function spin(at: number) {
      const elapsed = Math.max(0, at - start);
      const { landing: winner, remaining: ms } = target.current;
      if (!plan && winner !== undefined) {
        braking = elapsed;
        plan = brakePlan(elapsed, sectors[winner], labels.length, ms);
      }
      const done = plan && (reduced || elapsed - braking >= plan.duration);
      const angle = done
        ? plan!.end
        : reduced
          ? 0
          : plan
            ? plan.angleAt(elapsed - braking)
            : elapsed;
      el!.style.setProperty("--turn", angle + "deg");
      if (done) stop(true);
      else frame = requestAnimationFrame(spin);
    }
    frame = requestAnimationFrame(spin);
    return () => cancelAnimationFrame(frame);
  }, [active, labels.length, stopped]);
  const winner = stopped ? landing : undefined;
  return (
    <div className="wheel-stage" data-stopped={winner !== undefined}>
      <strong role="status">
        {!active
          ? "受付中"
          : winner === undefined
            ? "回転中"
            : result === undefined
              ? "出目　" + labels[winner]
              : "当選　" + labels[winner]}
      </strong>
      <div className="wheel-rim">
        <div
          className="wheel-disc"
          ref={disc}
          style={{
            background:
              "conic-gradient(from -45deg," +
              sectors
                .map(
                  (s, i) =>
                    colors[s] + " " + i * 90 + "deg " + (i + 1) * 90 + "deg",
                )
                .join(",") +
              ")",
            transform:
              "rotate(var(--turn, " +
              (winner === undefined ? 0 : -sectors[winner] * 90) +
              "deg))",
          }}
        >
          {sectors.map((s, i) => (
            <b
              key={s}
              style={{
                transform:
                  "rotate(" +
                  i * 90 +
                  "deg) translateY(-62px) rotate(calc(" +
                  -i * 90 +
                  "deg - var(--turn, " +
                  (winner === undefined ? 0 : -sectors[winner] * 90) +
                  "deg)))",
              }}
            >
              {labels[s]}
            </b>
          ))}
        </div>
        <span className="wheel-hub" aria-hidden="true">
          ℂ
        </span>
      </div>
    </div>
  );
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
  const landing =
    result ?? (r.landing?.round === t.index ? r.landing.winner : undefined);
  const values = inputs.map(units);
  const valid = values.every(Number.isSafeInteger);
  const stakes = labels.map((_, i) =>
    valid ? cents(values[i * 2], values[i * 2 + 1]) : cents(0),
  );
  let reason = "",
    sum = cents(0);
  let previews: string[] = [];
  try {
    sum = total(stakes);
    previews = stakes.map((stake, i) =>
      stake.re || stake.im ? format(payout(a, stake, i)) : "",
    );
    reason = !valid
      ? "0以上の数値を入力してください（小数は2桁まで）"
      : sum.re || sum.im
        ? shortage(view.me!.balance, sum)
        : "掛け金を入力してください";
  } catch {
    reason = "数値の範囲を超えています";
  }
  return (
    <section className="box">
      <h2>みんなのルーレット</h2>
      {r.lastWheel && r.lastWheel.round < t.index && (
        <p>
          前回の当選　<b>{labels[r.lastWheel.winner]}</b>
        </p>
      )}
      {!t.valid ? (
        <p>残り時間が短いため、新しい回はありません。</p>
      ) : (
        <>
          {t.open && (
            <p className="text-center font-bold tabular-nums">
              締切まであと{Math.ceil((t.close - now) / 1000)}秒
            </p>
          )}
          <Disc
            active={!t.open}
            landing={landing}
            result={result}
            remaining={t.draw - now}
            labels={labels}
          />
          <p>
            各目の確率は1/{labels.length}。
            {a.multiplier ? (
              <>
                <b>払戻額 ＝ 掛け金 × 当選した目 × {a.multiplier}</b>。i
                は左に90°、−1 は180°、−i
                は右に90°回転します。負の成分は残高から引かれます。
              </>
            ) : (
              "的中した目の掛け金を" + labels.length + "倍で払い戻します。"
            )}
          </p>
          {t.open && (
            <>
              <p>
                複数の目に賭けられます。残高を超える入力は残額に調整します。名前・掛け先・金額は全員に表示されます。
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
                          next[k] = limitStake(
                            inputs,
                            k,
                            e.target.value,
                            view.me!.balance,
                          );
                          set(next);
                        }}
                      />
                    );
                  }),
                ])}
              </div>
              {previews.some(Boolean) && (
                <div
                  className="rounded-xl bg-indigo-50 p-3 text-indigo-950"
                  aria-live="polite"
                >
                  <b>今回の掛け金が当たったら</b>
                  {previews.map(
                    (v, i) =>
                      v && (
                        <p key={i}>
                          {labels[i]} に {format(stakes[i])} → 払戻 {v}
                        </p>
                      ),
                  )}
                </div>
              )}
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
