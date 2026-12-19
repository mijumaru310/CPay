"use client";
import { createPortal } from "react-dom";
import { useRef, useState, useEffect } from "react";
import { game, type Config } from "@/config/game";
import type { Skill } from "@/config/skills";
import type { View } from "@/lib/game/model";
import { angle, format, magnitude, type Balance } from "@/lib/complex";
import { market } from "@/lib/game/rules";
import { simulate, type Move } from "@/lib/game/preview";
import { Foil } from "./foil";
import { Art } from "./art";
import Plane from "./plane";

const tips: Record<Skill, string> = {
  rotate_p60: "開始直後に使うと、第1市場の中心を狙えます。",
  rotate_n60: "今の角度が目標より60°進んでいたら、時計回りで戻せます。",
  imaginary: "実部の残高を虚部へ移して、虚部払いを試そう。",
  reverse: "両方が負なら、まとめて正に戻すチャンス。",
  conjugate: "虚部が負のとき、実部を変えずに虚部を正にできます。",
  absolute: "虚部での買い物を済ませてから、全額を実部に集めよう。",
  euler:
    "目標角度から自分の偏角を引いた分だけ回転し、さらに残高を1.2倍に伸ばせます。",
  real_bonus: "実部が負だと原点に近づくことがあります。先に符号を確認。",
  imaginary_bonus: "虚部の支払いを増やしたいときに。実部はそのままです。",
  dark_real: "実部がすでに負なら、さらに原点から離せます。",
  dark_imaginary: "虚部が負のときに使うと、スコアを伸ばせます。",
  amplifier: "同じ倍率なら、市場ボーナスを受け取った後の方が有利。",
  complex_boost: "距離を伸ばしながら約27°回転。目標角度に近づくか確認しよう。",
  double: "加算カードを先に使うと、加算分も1.8倍になります。",
  square: "1000点未満ではスコアが下がります。角度も2倍になります。",
  projection: "実部に集中しているときに有利。虚部の支払いは先に。",
  schrodinger: "試算で両方の結果を確認してから決めよう。",
  swap: "スロット用の虚部を確保。もう一度使うと元の向きに戻せます。",
  mirror: "虚部を残したまま、負の実部を買い物に使える状態に。",
  split: "両方の残高を増やして、SYNC の条件を狙えます。",
  vertical: "実部が大きいなら、先に SWAP を使ってみよう。",
  sync: "符号は不問。小さい方の絶対値が大きい方の半分以上なら成功です。",
  reboot: "買い物で1000点以下になるなら、購入後に使う方がお得です。",
  cross: "両方が正なら MIRROR や CONJUGATE を先に。0は対象外です。",
  merge: "両成分の大きさが近いほど有利。虚部を使い切る前に検討しよう。",
};
const tabs = ["遊び方", "カード図鑑", "試算"];
const move = (skill: Skill): Move => ({ skill, degrees: 0 });
function Basics({ c }: { c: Config }) {
  const rows = [
    [
      "スコアと残高の読み方",
      "横の数字が実部、i の付いた数字が虚部です。スコアは原点からの距離。300＋400i円なら500点、−900i円なら900点です。実部と虚部の支払いは別々です。",
    ],
    ...(c.skillMaster
      ? [
          [
            "スキルマスター賞",
            "使ったカードの種類が一番多い人に贈る賞です。同じカードは何枚使っても1種類。購入や入手だけでは数えません。",
          ],
        ]
      : []),
    [
      "市場ボーナス",
      c.market.interval / 1000 +
        "秒ごとに1回。目標の±" +
        c.market.range +
        "°以内で＋" +
        c.market.hit / 100 +
        "点、" +
        (c.market.justRange
          ? "±" +
            c.market.justRange +
            "°以内のジャストなら＋" +
            c.market.just / 100 +
            "点、"
          : "") +
        "範囲外でも＋" +
        c.market.base / 100 +
        "点。" +
        (c.market.feverMultiplier && c.market.feverMultiplier > 1
          ? "ラスト" +
            c.market.interval / 1000 +
            "秒は全ボーナスが" +
            c.market.feverMultiplier +
            "倍！"
          : "") +
        "向きは変わらず、−900i円に通常分を足すと−1000i円になります。",
    ],
    [
      "ガチャと合成",
      "ガチャは実部または虚部から" +
        c.draw.cost / 100 +
        "ずつ払い、合計" +
        c.draw.limit +
        "回まで。" +
        (c.fusion
          ? "「カード」で売買待ちでないNを2枚選ぶと、ランダムなRを1枚作れます。合成は" +
            c.fusion.limit +
            "回まで。"
          : ""),
    ],
    [
      "カードの売買",
      c.arcade
        ? "直接QRは読み取りで即決済。購入側に" +
          c.arcade.cashback * 100 +
          "%還元。マーケットは売り手負担の手数料" +
          c.arcade.fee * 100 +
          "%。"
        : "売る人は「受け取る」からカードのQRを表示。買う人は「支払う」で読み、金額を確認します。「友達」から専用QRで登録すると特典があります。",
    ],
    ...(c.encounter
      ? [
          [
            "ペアチャレンジ",
            "開始" +
              c.encounter.delay / 1000 +
              "秒後から" +
              c.encounter.period / 1000 +
              "秒ごとに" +
              c.encounter.duration / 1000 +
              "秒間。近くの人とギフトQRを読むと各自＋" +
              c.encounter.pair / 100 +
              (c.encounter.points ? "pt" : "i円") +
              "。毎回1人1組、通常ギフトの上限や以前の相手は問いません。目標達成時は全員＋" +
              c.encounter.group / 100 +
              (c.encounter.points
                ? "pt。絶対値が大きい成分を同じ向きに伸ばします。同じなら実部を優先します。"
                : "円。"),
          ],
        ]
      : []),
    ...(c.slot
      ? [
          [
            "ビットスロット",
            "初回は無料。その後は虚部の" +
              100 / c.slot.divisor +
              "%以内で" +
              c.slot.limit +
              "回まで。" +
              (c.slot.multipliers[0] > 0
                ? "000と1が2個の出目で掛け金分のプラス。"
                : "1が2個で掛け金分のプラス。") +
              "111なら掛け金の" +
              c.slot.multipliers[3] +
              "倍のプラス。それ以外は掛け金を失います。",
          ],
        ]
      : []),
    ...(c.battle
      ? [
          [
            "コードバトル",
            "さまざまな言語のコードの出力を3問予想。CPUか相手と正解数で競い、CPU戦は勝敗で掛け金分が増減します。" +
              (c.battle.duelGain
                ? "QR戦は勝てば掛け金の" +
                  c.battle.duelGain +
                  "倍増加、負ければ掛け金分減少。時間切れは保存分を採点。"
                : "") +
              "同点は増減なし。本番は" +
              c.battle.limit +
              "戦まで。無料練習は何度でもできます。",
          ],
        ]
      : []),
    ...(c.arcade
      ? [
          [
            "ギフトと対戦",
            "QRを読むだけでギフト交換または同時対戦。対戦は相手が指定した掛け金で" +
              c.arcade.duel / 1000 +
              "秒間。",
          ],
        ]
      : c.social
        ? [
            [
              "友達との協力",
              "友達に合図を送り、" +
                c.social.ttl / 1000 +
                "秒以内に応えると2人に同じ金額と、それぞれランダムなカードが届きます。同じ相手とは1回、合計" +
                c.social.limit +
                "組まで。ほしい物は友達だけに共有されます。",
            ],
          ]
        : []),
    [
      "動けなくなったら",
      "「その他」で緊急回転の条件を確認。自己破産は" +
        c.bankruptcy.limit +
        "回まで。手札を失い、" +
        format(c.bankruptcy.balance) +
        "と新しい" +
        c.bankruptcy.cards +
        "枚に戻ります。" +
        (c.bankruptcy.resetActions
          ? "売買・ガチャなどの利用枠が戻ります。市場・ギフトと履歴は残ります。"
          : "各機能の使用回数は戻りません。"),
    ],
  ];
  return (
    <>
      <div className="guide-hero">
        <div>
          <small>最初の一歩</small>
          <h2>原点から一番遠くへ</h2>
          <p>終了時の距離で勝負。マイナスでも優勝できます。</p>
        </div>
        <Art skill="rotate_p60" size={80} />
      </div>
      <ol className="steps">
        {[
          c.slot
            ? "ホームでビットスロットを無料で回す"
            : "カードから ROTATE +60 を使う",
          "第1市場で角度を確認して受け取る",
          "試算でカードの順番を比べてみる",
        ].map((t, i) => (
          <li key={t}>
            <b>{i + 1}</b>
            {t}
          </li>
        ))}
      </ol>
      <h3>知りたいことから読む</h3>
      <div className="guide-group">
        {rows.map(([title, body]) => (
          <details key={title}>
            <summary>{title}</summary>
            <p>{body}</p>
          </details>
        ))}
      </div>
    </>
  );
}
export function Outlook({
  z,
  c,
  steps,
  view,
}: {
  z: Balance;
  c: Config;
  steps: Move[];
  view?: View;
}) {
  const r = view?.room;
  return (
    <div className="outlook">
      {simulate(z, steps, c).map(({ z: after, prob }, i) => {
        const delta = magnitude(after) - magnitude(z),
          theta = angle(after);
        const m = r && view ? market(after, r.start, r.end, view.now, c) : null;
        return (
          <div key={i}>
            <Plane points={[z, after]} trail size={154} />
            <small>青・使用前 {format(z)} → 赤・使用後</small>
            <br />
            <strong>
              {prob < 1 ? Math.round(prob * 100) + "%　" : ""}
              {format(after)}
            </strong>
            <p>
              {magnitude(after).toFixed(2)}点　
              <span className={delta < 0 ? "loss" : "gain"}>
                {delta > 0 ? "＋" : ""}
                {delta.toFixed(2)}点
              </span>
            </p>
            <small>
              偏角 {theta === null ? "なし" : theta.toFixed(1) + "°"}
              {m && !view?.me?.claims.includes(m.index)
                ? " ・ 市場 ＋" + m.amount / 100 + "点"
                : ""}
            </small>
          </div>
        );
      })}
    </div>
  );
}
export default function Guide({
  view,
  start = 0,
  label = "ガイド",
  compact = false,
}: {
  view?: View;
  start?: number;
  label?: string;
  compact?: boolean;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        className={compact ? "guide-short" : "guide-open"}
        onClick={() => setOpen(true)}
      >
        {label}
      </button>
      {open &&
        createPortal(
          <Sheet view={view} start={start} close={() => setOpen(false)} />,
          document.body,
        )}
    </>
  );
}
function Sheet({
  view,
  start,
  close,
}: {
  view?: View;
  start: number;
  close: () => void;
}) {
  const c = view?.room.config ?? game,
    z = view?.me?.balance ?? c.initial;
  const order = { N: 0, R: 1, SSR: 2 };
  const ids = (Object.keys(c.skills) as Skill[]).sort(
    (a, b) => order[c.skills[a].rarity] - order[c.skills[b].rarity],
  );
  const ref = useRef<HTMLDialogElement>(null),
    body = useRef<HTMLDivElement>(null);
  const [tab, setTab] = useState(start),
    [query, search] = useState(""),
    [rarity, filter] = useState("すべて");
  const [first, setFirst] = useState(
    move(c.skills.swap ? "swap" : "real_bonus"),
  );
  const [second, setSecond] = useState<Move | undefined>(
    move(c.skills.vertical ? "vertical" : "amplifier"),
  );
  useEffect(() => {
    const el = ref.current!;
    el.showModal();
    return () => el.close();
  }, []);
  function go(i: number) {
    setTab(i);
    body.current?.scrollTo(0, 0);
  }
  const found = ids.filter((id) => {
    const s = c.skills[id];
    return (
      (rarity === "すべて" || s.rarity === rarity) &&
      [s.name, s.effect, tips[id]]
        .join(" ")
        .toLowerCase()
        .includes(query.toLowerCase().trim())
    );
  });
  const available = view?.me?.cards.filter((x) => !x.code) ?? [];
  const moves = second ? [first, second] : [first];
  return (
    <dialog
      ref={ref}
      className="manual"
      aria-label="CPay ガイド"
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
    >
      <div className="sheet">
        <div className="sheet-head">
          <h2>ℂ Pay ガイド</h2>
          <button onClick={close}>閉じる</button>
        </div>
        <div className="switcher">
          {tabs.map((t, i) => (
            <button key={t} aria-pressed={tab === i} onClick={() => go(i)}>
              {t}
            </button>
          ))}
        </div>
        <div ref={body} className="sheet-body">
          {tab === 0 ? (
            <Basics c={c} />
          ) : tab === 1 ? (
            <>
              <input
                type="search"
                aria-label="カードを検索"
                value={query}
                onChange={(e) => search(e.target.value)}
                placeholder="名前・効果・使いどころで検索"
              />
              <div className="switcher">
                {["すべて", "N", "R", "SSR"].map((t) => (
                  <button
                    key={t}
                    aria-pressed={t === rarity}
                    onClick={() => filter(t)}
                  >
                    {t}
                  </button>
                ))}
              </div>
              <small>
                全{ids.length}種中 {found.length}件 ・ 確率は1回あたりの目安
              </small>
              <div className="guide-group">
                {found.map((id) => {
                  const s = c.skills[id],
                    pct =
                      c.draw.weights[s.rarity] /
                      ids.filter((k) => c.skills[k].rarity === s.rarity).length;
                  return (
                    <details key={id}>
                      <summary>
                        <Art skill={id} size={46} />
                        <div>
                          <b>{s.name}</b>
                          <small>
                            {s.rarity} ・ 約{+pct.toFixed(2)}%
                          </small>
                        </div>
                      </summary>
                      {s.rarity !== "N" && (
                        <div className="collection-foil">
                          <Foil config={c} skill={id} />
                        </div>
                      )}
                      <p>{s.effect}</p>
                      <p>{tips[id]}</p>
                      <p>売買価格 {format(s.trade)}</p>
                      <button
                        className="guide-open"
                        onClick={() => {
                          setFirst(move(id));
                          setSecond(undefined);
                          go(2);
                        }}
                      >
                        このカードを試す
                      </button>
                    </details>
                  );
                })}
              </div>
              {!found.length && <p>条件に合うカードがありません。</p>}
            </>
          ) : (
            <>
              <div className="trial-origin">
                <Plane points={[z]} size={86} />
                <div>
                  <small>{view?.me ? "現在の残高" : "初期残高"}</small>
                  <h2>{format(z)}</h2>
                  {magnitude(z).toFixed(2)}点
                </div>
              </div>
              <p>持っていないカードも試せます。残高や手札は変わりません。</p>
              {[first, second].map((item, i) => {
                const choose = (next: Move | undefined) => {
                  if (i === 0 && next) setFirst(next);
                  else setSecond(next);
                };
                return (
                  <div className="pick-card" key={i}>
                    {item && <Art skill={item.skill} size={44} />}
                    <label>
                      {i + 1}枚目
                      <select
                        value={item?.skill ?? ""}
                        onChange={(e) =>
                          choose(
                            e.target.value
                              ? move(e.target.value as Skill)
                              : undefined,
                          )
                        }
                      >
                        {i === 1 && <option value="">使わない</option>}
                        {ids.map((id) => (
                          <option key={id} value={id}>
                            {c.skills[id].name}
                            {available.some((x) => x.skill === id)
                              ? " ・ 所持"
                              : ""}
                          </option>
                        ))}
                      </select>
                    </label>
                    {item && <small>{c.skills[item.skill].effect}</small>}
                    {item?.skill === "euler" && (
                      <label>
                        角度 {item.degrees}°
                        <input
                          type="range"
                          min={-c.effects.euler}
                          max={c.effects.euler}
                          value={item.degrees}
                          onChange={(e) =>
                            choose({ ...item, degrees: +e.target.value })
                          }
                        />
                      </label>
                    )}
                  </div>
                );
              })}
              <div aria-live="polite">
                <h3>{second ? "1枚目 → 2枚目" : "使った後"}</h3>
                <Outlook c={c} z={z} steps={moves} view={view} />
                {second && (
                  <>
                    <h3>逆の順番</h3>
                    <Outlook c={c} z={z} steps={[second, first]} view={view} />
                  </>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </dialog>
  );
}
