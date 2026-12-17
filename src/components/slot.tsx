"use client";
import { useState } from "react";
import { Button } from "./ui/button";
import type { View } from "@/lib/game/model";
import { cents, format } from "@/lib/complex";

const money = (value: number) => format(cents(0, value));
export default function Slot({
  view,
  send,
}: {
  view: View;
  send: (kind: string, body: object) => Promise<void>;
}) {
  const p = view.me!,
    s = view.room.config.slot,
    n = p.spins ?? 0,
    result = p.lastSpin;
  const [stake, setStake] = useState(s.stakes[0]);
  const left = s.limit + 1 - n;
  const boosted = s.multipliers[0] > 0;
  const wins = boosted ? 5 : 4;
  return (
    <section className="box">
      <h2>ビットスロット</h2>
      <div className="reels" key={n} aria-hidden="true">
        {(result?.bits ?? "???").split("").map((v, i) => (
          <b key={i}>{v}</b>
        ))}
      </div>
      {result && (
        <p role="status" className="text-center font-bold text-xl">
          <small className="block">
            {n === 1 ? "初回無料の結果" : "直前の結果"}
          </small>
          {result.bits}　{result.delta > 0 ? "＋" : ""}
          {money(result.delta)}
        </p>
      )}
      {!n ? (
        <>
          <p>
            最初の1回は無料。左のビットが0なら＋{money(s.free[0])}、1なら＋
            {money(s.free[1])}。どちらも確率は半分です。
          </p>
          <p>
            虚数の i
            は複素平面の縦方向。実部はそのまま、虚部が増えると点が上に動きます。
          </p>
          <Button
            className="w-full"
            onClick={() => send("spin", { index: 0, stake: 0 })}
          >
            無料で回す
          </Button>
        </>
      ) : (
        <>
          <p>当選率 {(wins / 8) * 100}% ・ 1回ごとの虚部の増減</p>
          <div className="grid grid-cols-3 text-center bg-slate-100 rounded-xl py-3">
            {[
              "111",
              boosted ? "000 または 1が2個" : "1が2個",
              boosted ? "1が1個" : "1が0〜1個",
            ].map((label, i) => {
              const delta = s.multipliers[3 - i] * stake;
              return (
                <div key={label}>
                  <b className="grid place-items-center text-sm min-h-11">
                    {label}
                  </b>
                  <small className="block">
                    {[1, wins - 1, 8 - wins][i]}/8
                  </small>
                  {delta > 0 ? "＋" : ""}
                  {money(delta)}
                </div>
              );
            })}
          </div>
          <h3>
            掛け金 ・{" "}
            {s.divisor === 1
              ? "虚部の残高まで"
              : "虚部の" + 100 / s.divisor + "%まで"}
          </h3>
          <div className="grid grid-cols-3 gap-2">
            {s.stakes.map((v) => (
              <Button
                key={v}
                onClick={() => setStake(v)}
                aria-pressed={v === stake}
                variant={stake === v ? "default" : "outline"}
                disabled={!left || v * s.divisor > p.balance.im}
              >
                {money(v)}
              </Button>
            ))}
          </div>
          <Button
            className="w-full"
            disabled={!left || stake * s.divisor > p.balance.im}
            onClick={() => send("spin", { index: n, stake })}
          >
            {!left
              ? "上限に達しました"
              : stake * s.divisor > p.balance.im
                ? "虚部が不足しています"
                : money(stake) + "を賭ける ・ 残り" + left + "回"}
          </Button>
        </>
      )}
    </section>
  );
}
