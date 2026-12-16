"use client";
import { useState } from "react";
import { Reveal } from "@/components/reveal";
import { game } from "@/config/game";
import type { Skill } from "@/config/skills";
import { prepareSound } from "@/lib/sound";
import { Button } from "@/components/ui/button";
import { limit, names, newRound, record, snapshot } from "./model";

const card = "rounded-2xl bg-white p-5 shadow-sm space-y-4";
const actions = {
  registration: "友達登録を承認",
  trade: "REAL BONUS を140円で売る",
  bonus: "REAL BONUS を使う",
};
export default function DebugPanel() {
  const [demo, preview] = useState<Skill>();
  const [rounds, setRounds] = useState(() => [newRound(1)]);
  const [selected, select] = useState(0);
  const [a, setA] = useState(0),
    [b, setB] = useState(1);
  const [at, setAt] = useState(1);
  const [from, setFrom] = useState(0),
    [to, setTo] = useState(600);
  const [note, setNote] = useState(
    "友達登録を承認してから、カードを売ってみましょう。",
  );
  const round = rounds[selected],
    live = round.end === null;
  const end = round.end ?? 600;
  const current = snapshot(round, 0, end).players;
  const person = current[a];
  const view =
    Number.isInteger(from) &&
    Number.isInteger(to) &&
    from >= 0 &&
    from < to &&
    to <= end
      ? snapshot(round, from, to)
      : null;
  function switchTo(i: number, last: number) {
    select(i);
    setFrom(0);
    setTo(last);
    setNote("");
  }
  function act(kind: keyof typeof actions) {
    try {
      const next = record(round, { kind, at, a, b });
      setRounds([...rounds.slice(0, -1), next]);
      setNote("反映しました ・ " + actions[kind]);
      setAt(Math.min(at + 1, 599));
    } catch (e) {
      setNote((e as Error).message);
    }
  }
  function close(retry: boolean) {
    if (
      !window.confirm(
        retry
          ? "現在の記録を残し、全員初期状態で新しい試合を始めますか？"
          : "この試合の操作を終了しますか？",
      )
    )
      return;
    const last = Math.min(
      600,
      Math.max(at + 1, (round.events.at(-1)?.at ?? 0) + 1),
    );
    const saved = [...rounds.slice(0, -1), { ...round, end: last }];
    if (retry) {
      saved.push(newRound(saved.length + 1));
      setAt(1);
    }
    setRounds(saved);
    switchTo(saved.length - 1, retry ? 600 : last);
  }
  return (
    <main className="max-w-5xl mx-auto px-4 pb-12">
      <header className="py-6 flex items-center justify-between">
        <h1 className="text-xl font-black">
          <span className="text-primary mr-3">ℂ Pay</span>デバッグ
        </h1>
        <span className="text-xs font-bold bg-red-100 text-red-900 rounded-full px-3 py-2">
          ローカル専用
        </span>
      </header>
      <section className={card}>
        <h2>ガチャ演出プレビュー</h2>
        <p>試合の残高や回数は変わりません。</p>
        <div className="flex flex-wrap gap-2">
          {(
            [
              "rotate_p60",
              "schrodinger",
              "euler",
              "double",
              "square",
              "merge",
            ] as const
          ).map((id) => (
            <Button
              key={id}
              variant="outline"
              onClick={() => {
                prepareSound();
                preview(id);
              }}
            >
              {game.skills[id].rarity} ・ {game.skills[id].name}
            </Button>
          ))}
        </div>
        {demo && (
          <Reveal skill={demo} config={game} close={() => preview(undefined)} />
        )}
      </section>
      <p className="mb-5 text-sm text-slate-600">
        架空の5人と実部だけで試せるシミュレーターです。QR確認・決済成立を模擬します。再読み込みで記録は消えます。
      </p>
      <div className="grid md:grid-cols-2 gap-4 items-start">
        <div className="space-y-4">
          <section className={card}>
            <div className="flex items-center justify-between">
              <h2 className="font-bold">試合を選択</h2>
              <select
                aria-label="試合"
                value={selected}
                onChange={(e) => {
                  const i = Number(e.target.value);
                  switchTo(i, rounds[i].end ?? 600);
                }}
              >
                {rounds.map((r, i) => (
                  <option key={r.id} value={i}>
                    第{r.id}試合 ・ {r.end === null ? "進行中" : "終了"}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex gap-3">
              {[a, b].map((v, i) => (
                <label key={i} className="text-sm flex-1">
                  {i ? "相手・買い手" : "本人・売り手"}
                  <select
                    className="mt-1 w-full"
                    value={v}
                    onChange={(e) => (i ? setB : setA)(Number(e.target.value))}
                  >
                    {names.map((name, j) => (
                      <option key={name} value={j}>
                        {name}
                      </option>
                    ))}
                  </select>
                </label>
              ))}
            </div>
            <div className="bg-primary rounded-2xl text-white p-5">
              <div className="text-sm">{person.name} の残高</div>
              <strong className="text-3xl">
                {person.balance.toLocaleString("ja-JP")} 円
              </strong>
              <p className="mt-3 text-sm">
                登録特典 {Math.min(limit, person.friends.size)} / {limit}
                　初取引特典 {Math.min(limit, person.traded.size)} / {limit}
              </p>
              <p className="text-sm">
                ROTATE −60 × {person.rotations}　 REAL BONUS × {person.bonuses}
              </p>
            </div>
            {live && (
              <>
                <label className="text-sm flex items-center gap-2">
                  操作時刻（開始から秒）
                  <input
                    className="w-24"
                    type="number"
                    min={0}
                    max={599}
                    value={at}
                    onChange={(e) =>
                      setAt(
                        Math.min(
                          599,
                          Math.max(0, Math.floor(Number(e.target.value))),
                        ),
                      )
                    }
                  />
                </label>
                <div className="flex flex-wrap gap-2">
                  {(Object.keys(actions) as (keyof typeof actions)[]).map(
                    (k) => (
                      <Button
                        key={k}
                        onClick={() => act(k)}
                        variant={k === "registration" ? "default" : "outline"}
                      >
                        {actions[k]}
                      </Button>
                    ),
                  )}
                </div>
              </>
            )}
            <p role="status" className="text-sm text-slate-600">
              {note}
            </p>
          </section>
          <section className={card}>
            <h2 className="font-bold">マイショップ</h2>
            <div className="flex gap-2 flex-wrap">
              {person.shop.map((s, i) => (
                <span
                  key={s}
                  className={
                    "text-xs font-bold rounded-lg p-2 " +
                    (i < 3 ? "bg-slate-100" : "bg-blue-50 text-blue-800")
                  }
                >
                  {s}
                </span>
              ))}
            </div>
            <p className="text-xs">グレーは共通3種、青は本人向け4種です。</p>
          </section>
        </div>
        <div className="space-y-4">
          <section className={card}>
            <h2 className="font-bold">結果発表プレビュー</h2>
            <div className="flex items-center gap-2 text-sm">
              開始
              <input
                aria-label="集計開始秒"
                className="w-20"
                type="number"
                value={from}
                onChange={(e) => setFrom(Number(e.target.value))}
              />
              終了
              <input
                aria-label="集計終了秒"
                className="w-20"
                type="number"
                value={to}
                onChange={(e) => setTo(Number(e.target.value))}
              />
              秒
            </div>
            <p className="text-xs text-slate-500">
              0〜{end}
              秒。順位は終了直前の残高、取引数・交流人数は指定区間で集計します。
            </p>
            <Button
              variant="outline"
              onClick={() => {
                setFrom(0);
                setTo(end);
              }}
            >
              全時間に戻す
            </Button>
            {view ? (
              <>
                <p className="text-sm font-bold">
                  区間内の取引　{view.sales} 件
                </p>
                {view.players
                  .toSorted((x, y) => y.balance - x.balance)
                  .map((p) => (
                    <div
                      key={p.name}
                      className="flex justify-between items-center border-t border-slate-100 pt-3 text-sm"
                    >
                      <span>
                        {1 +
                          view.players.filter((x) => x.balance > p.balance)
                            .length}
                        位　{p.name}
                      </span>
                      <span className="text-slate-500">
                        交流 {p.contacts.size}人
                      </span>
                      <strong>{p.balance.toLocaleString("ja-JP")} 円</strong>
                    </div>
                  ))}
              </>
            ) : (
              <p role="alert">開始・終了時刻を確認してください。</p>
            )}
            {live && (
              <div className="flex gap-2 flex-wrap">
                <Button variant="outline" onClick={() => close(false)}>
                  終了
                </Button>
                <Button onClick={() => close(true)}>
                  新しい試合でやり直す
                </Button>
              </div>
            )}
            {!live && selected === rounds.length - 1 && (
              <Button
                onClick={() => {
                  setRounds([...rounds, newRound(rounds.length + 1)]);
                  setAt(1);
                  switchTo(rounds.length, 600);
                }}
              >
                次の試合を作成
              </Button>
            )}
          </section>
          <section className={card}>
            <h2 className="font-bold">操作履歴</h2>
            {!round.events.length && (
              <p className="text-sm">まだ操作がありません。</p>
            )}
            {round.events.toReversed().map((e, i) => (
              <p className="text-sm" key={i}>
                {e.at}秒　{names[e.a]}
                {e.kind !== "bonus" ? " → " + names[e.b] : ""}　
                {actions[e.kind]}
              </p>
            ))}
          </section>
        </div>
      </div>
    </main>
  );
}
