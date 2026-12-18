"use client";
import Encounter from "@/components/encounter";
import { useState, useEffect } from "react";
import { QRCodeSVG } from "qrcode.react";
import { Button } from "@/components/ui/button";
import Letter from "@/components/letter";
import { Report, Questions } from "@/components/battle";
import Friends from "@/components/friends";
import Tour from "@/components/tour";
import Plane from "@/components/plane";
import Reader from "@/components/reader";
import { type View, clock, remaining } from "@/lib/game/model";
import {
  angle,
  format,
  magnitude,
  shortage,
  cents,
  scale,
} from "@/lib/complex";
import Guide, { Outlook } from "@/components/guide";
import { market } from "@/lib/game/rules";
import { Art, Icon } from "@/components/art";
import { sortedCards, orderings, stacks } from "@/lib/game/cards";
import Wheel from "@/components/wheel";
import Slot from "@/components/slot";
import Battle from "@/components/battle";
import PathLog from "@/components/path-log";
import { shopLabel } from "@/lib/game/campaign";

type Send = (kind: string, params?: object) => Promise<void>;
function QR({
  code,
  friend = false,
  mode,
}: {
  code: string;
  friend?: boolean;
  mode?: string;
}) {
  return (
    <div className="text-center bg-white py-2">
      <QRCodeSVG
        className="mx-auto max-w-full"
        size={218}
        marginSize={4}
        value={
          location.origin +
          location.pathname +
          "#" +
          (mode ?? (friend ? "friend" : "pay")) +
          "=" +
          code
        }
      />
      <strong className="tracking-widest">{code}</strong>
      <small className="block">目の前の相手だけに見せてください</small>
    </div>
  );
}
function focusMatch(node: HTMLDivElement | null) {
  if (node) window.scrollTo(0, 0);
}
const tabs = ["ホーム", "カード", "友達", "履歴", "その他"];
export default function Dashboard({
  view,
  send,
  closed,
  dismiss,
}: {
  view: View;
  send: Send;
  closed: string;
  dismiss: (id: string) => void;
}) {
  const { room: r } = view,
    p = view.me!,
    c = r.config,
    z = p.balance;
  const arcade = c.arcade;

  const [tour, setTour] = useState(false);
  const [tab, setTab] = useState("ホーム"),
    [selected, select] = useState(""),
    [degrees, rotate] = useState(0);
  const [order, sort] = useState(orderings[0]);
  const [materials, pick] = useState<string[]>([]);
  const [axis, choose] = useState<"re" | "im">("re"),
    [revision, confirmReset] = useState<number>();
  const [tick, advance] = useState({ base: view.now, ms: 0 });
  useEffect(() => {
    const start = performance.now();
    const timer = setInterval(
      () => advance({ base: view.now, ms: performance.now() - start }),
      300,
    );
    return () => clearInterval(timer);
  }, [view.now]);
  const now = view.now + (tick.base === view.now ? tick.ms : 0);
  const m = market(z, r.start, r.end, now, c);
  const card = p.cards.find((x) => x.id === selected);
  const available = p.cards.filter(
    (x) => !x.code && c.skills[x.skill].rarity === "N",
  );
  const chosen = materials.filter((id) => available.some((x) => x.id === id));
  const challenge = p.challenge && p.challenge.until > now ? p.challenge : null;
  const signal = p.signal && p.signal.until > now ? p.signal : null;
  const alert =
    signal?.to === p.id
      ? p.friends[signal.from]?.name +
        "さんから合図　残り" +
        Math.ceil((signal.until - now) / 1000) +
        "秒"
      : p.request
        ? p.requestName + "さんから友達申請"
        : "";
  const [battleTarget, chooseOpponent] = useState<{
    id: string | null;
    previous?: string;
  }>({ id: "" });
  function challengeFriend(id: string | null) {
    chooseOpponent({ id, previous: p.lastBattle?.id });
    go("コードバトル");
  }
  const theta = angle(z);
  const friends = Object.values(p.friends);
  const contacts = new Set(p.history.map((e) => e.peer).filter(Boolean)).size;
  function go(name: string) {
    setTab(name);
    pick([]);
    select("");
    confirmReset(undefined);
    window.scrollTo(0, 0);
  }
  const reader = (friend: boolean) => (
    <Reader
      friend={friend}
      view={view}
      submit={(kind, code) => {
        void send(kind, { code });
        go(kind === "joinDuel" ? "コードバトル" : "ホーム");
      }}
    />
  );
  const drawReason =
    p.draws >= c.draw.limit
      ? "利用上限です"
      : shortage(z, axis === "re" ? cents(c.draw.cost) : cents(0, c.draw.cost));
  const eligible =
    z.re <= 0 &&
    z.im <= 0 &&
    (z.re !== 0 || z.im !== 0) &&
    p.rescues < c.emergency;
  const duel = p.live;
  if (duel)
    return (
      <div ref={focusMatch}>
        <div className="box sticky top-0 z-10">
          <h2>
            {duel.name}さんと対戦中　残り
            {Math.max(0, Math.ceil((duel.until - now) / 1000))}秒
          </h2>
          <b>
            掛け金{" "}
            {format(
              duel.axis === "re" ? cents(duel.stake) : cents(0, duel.stake),
            )}
          </b>
        </div>
        {duel.until <= now ? (
          <p>結果を確認中…</p>
        ) : duel.answers ? (
          <section className="box">回答済み・相手の回答待ち</section>
        ) : (
          <Questions
            key={duel.id}
            session={c.battle.duelGain ? { room: r.id, ...duel } : undefined}
            quiz={duel.quiz}
            label="回答を確定する"
            finish={(answers) =>
              void send("answer", { challengeId: duel.id, answers })
            }
          />
        )}
      </div>
    );
  if (
    arcade &&
    p.lastBattle?.name &&
    p.lastBattle.id !== closed &&
    p.lastBattle.id === p.duelResult
  )
    return (
      <>
        <Report r={p.lastBattle} />
        <Button
          className="w-full"
          onClick={() => {
            dismiss(p.lastBattle!.id);
            go("ホーム");
          }}
        >
          ホームへ戻る
        </Button>
      </>
    );
  return (
    <>
      <Encounter
        room={r}
        now={now}
        name={p.name}
        open={tab === "友達" || tab === "支払う" ? undefined : () => go("友達")}
      />
      <Tour replay={tour} done={() => setTour(false)} />
      <div className="box summary" data-tour="balance">
        <div className="flex justify-between text-sm">
          <span>利用可能残高</span>
          <b className="text-primary">残り {clock(remaining(r, now))}</b>
        </div>
        <div className="amount" key={z.re + "/" + z.im}>
          {z.re !== 0 || !z.im ? format(cents(z.re)).slice(0, -1) : ""}
          <span className="text-blue-700">
            {z.im !== 0 &&
              (z.re !== 0 && z.im > 0 ? "＋" : "") +
                format(cents(0, z.im)).slice(0, -1)}
          </span>
          <small> 円</small>
        </div>
        <div className="flex justify-between">
          <small>スコア {magnitude(z).toFixed(2)}</small>
          <small>偏角 {theta === null ? "なし" : theta.toFixed(1) + "°"}</small>
        </div>
        {tab === "ホーム" ? (
          <div data-tour="pay" className="grid grid-cols-2 gap-2">
            <Button className="pay-action" onClick={() => go("支払う")}>
              <Icon name="支払う" />
              <span>
                支払う<small>QRを読む</small>
              </span>
            </Button>
            <Button
              className="pay-action"
              variant="outline"
              onClick={() => go("受け取る")}
            >
              <Icon name="受け取る" />
              <span>
                受け取る<small>カードを売る</small>
              </span>
            </Button>
          </div>
        ) : (
          <button
            className="text-sm text-primary font-bold cursor-pointer"
            onClick={() => go("ホーム")}
          >
            ‹ ホームに戻る
          </button>
        )}
      </div>
      {challenge?.receiver === p.id && tab !== "コードバトル" && (
        <button
          className="friend-alert duel-alert"
          onClick={() => challengeFriend(challenge.sender)}
        >
          {p.friends[challenge.sender]?.name}さんから対戦の招待　残り
          {Math.ceil((challenge.until - now) / 1000)}秒　回答する ›
        </button>
      )}
      {alert &&
        challenge?.receiver !== p.id &&
        (tab !== "友達" || signal?.to === p.id) && (
          <button
            className="friend-alert"
            onClick={() =>
              tab === "友達"
                ? document
                    .querySelector(".pair-call")
                    ?.scrollIntoView({ block: "center" })
                : go("友達")
            }
          >
            {alert}　確認する ›
          </button>
        )}
      {tab === "ホーム" && (
        <>
          <div data-tour="cards" className="box grid grid-cols-3 gap-2">
            {["カード", "ショップ", "ガチャ"].map((t, i) => (
              <button className="tile" key={t} onClick={() => go(t)}>
                <b>
                  <Icon name={t} />
                </b>
                {t}
                <small>
                  {
                    [
                      p.cards.length + "枚",
                      "全" + p.shop.length + "種",
                      "残り" + (c.draw.limit - p.draws) + "回",
                    ][i]
                  }
                </small>
              </button>
            ))}
          </div>
          {c.social && (
            <button
              data-tour="friends"
              className="battle-link friend-link"
              onClick={() => go("友達")}
            >
              <Icon name="友達" />
              <span>
                <strong>{arcade ? "ギフト交換" : "友達と遊ぶ"}</strong>
                <small>
                  {arcade
                    ? "QRでお互いにカードと虚数を獲得"
                    : "協力ミッション・ほしい物リスト"}
                </small>
              </span>
              <b>{arcade ? (p.gifts?.length ?? 0) : friends.length}人 ›</b>
            </button>
          )}
          {arcade && (
            <button
              className="battle-link wheel-link"
              onClick={() => go("ルーレット")}
            >
              <svg
                width="26"
                height="26"
                viewBox="0 0 32 32"
                fill="none"
                aria-hidden="true"
              >
                <circle
                  cx="16"
                  cy="17"
                  r="13"
                  stroke="#ffe2a0"
                  strokeWidth="2"
                />
                <path d="M16 17 9 10a10 10 0 0 1 14 0Z" fill="#ff8197" />
                <path d="M16 17 23 10a10 10 0 0 1 0 14Z" fill="#75dfff" />
                <path d="M16 17 23 24a10 10 0 0 1-14 0Z" fill="#5fe1bb" />
                <path d="M16 17 9 24a10 10 0 0 1 0-14Z" fill="#be9bff" />
                <circle cx="16" cy="17" r="3" fill="white" />
                <path d="M12 1h8l-4 8z" fill="#ffdf7a" />
              </svg>
              <span>
                <strong>みんなのルーレット</strong>
                <small>{arcade.labels.join(" ・ ")} から選ぶ</small>
              </span>
            </button>
          )}
          {c.slot && (
            <button
              data-tour="play"
              className="battle-link slot-link"
              onClick={() => go("ビットスロット")}
            >
              <span className="bit-mark" aria-hidden="true">
                01
              </span>
              <span>
                <strong>ビットスロット</strong>
                <small>
                  {p.spins
                    ? "虚部を賭けて 111 を狙おう"
                    : "初回無料 ・ 虚部が必ず増える"}
                </small>
              </span>
              <b>
                {p.spins
                  ? "残り" + (c.slot.limit + 1 - p.spins) + "回"
                  : "＋" + c.slot.free[0] / 100 + "i円〜"}{" "}
                ›
              </b>
            </button>
          )}
          {c.battle && (
            <button className="battle-link" onClick={() => challengeFriend("")}>
              <Icon name="コードバトル" />
              <span>
                <strong>コードバトル</strong>
                <small>
                  {challenge
                    ? challenge.receiver === p.id
                      ? "友達から招待が届いています"
                      : "友達の回答待ち"
                    : arcade
                      ? "CPU戦・QR対戦"
                      : "1人で挑戦・友達と対戦"}
                </small>
              </span>
              <b>残り{c.battle.limit - (p.battles ?? 0)}戦 ›</b>
            </button>
          )}
          {m && (
            <section className="box">
              <div className="flex justify-between items-center">
                <h2>
                  第{m.index + 1}市場
                  {m.fever && (
                    <span className="ml-2 text-xs bg-red-100 text-primary px-2 py-0.5 rounded-full">
                      ラスト90秒 2倍
                    </span>
                  )}
                </h2>
                <small>あと {clock(Math.ceil((m.until - now) / 1000))}</small>
              </div>
              <div data-tour="market" className="flex items-center">
                <div className="w-1/2">
                  <Plane
                    points={[z]}
                    target={m.target}
                    justRange={c.market.justRange}
                    size={134}
                  />
                </div>
                <div>
                  <small>目標角度</small>
                  <h1>{m.target}°</h1>
                  {c.market.justRange ? (
                    <p>
                      ±{c.market.justRange}°で＋
                      {(c.market.just *
                        (m.fever ? (c.market.feverMultiplier ?? 1) : 1)) /
                        100}
                    </p>
                  ) : null}
                  <p>
                    ±{c.market.range}°で＋
                    {(c.market.hit *
                      (m.fever ? (c.market.feverMultiplier ?? 1) : 1)) /
                      100}
                  </p>
                  <small>次回 {m.next === null ? "なし" : m.next + "°"}</small>
                </div>
              </div>
              {!p.claims.includes(m.index) && (
                <div className="market-preview">
                  <b>
                    {m.tier === "just"
                      ? "ジャスト角度！"
                      : m.tier === "hit"
                        ? "角度一致"
                        : "通常分（範囲外）"}{" "}
                    ・ スコア＋{m.amount / 100}
                  </b>
                  <p>受取後 {format(m.after)}</p>
                  <small>
                    {theta === null
                      ? "原点では実部に加算します。"
                      : "向きは変えず、原点からの距離が増えます。"}
                  </small>
                </div>
              )}
              <Button
                className="w-full"
                disabled={p.claims.includes(m.index)}
                onClick={() => send("claim", { index: m.index })}
              >
                {p.claims.includes(m.index)
                  ? "受け取り済み"
                  : "市場ボーナスを受け取る ＋" + m.amount / 100}
              </Button>
            </section>
          )}
          {!arcade && (
            <button className="box w-full text-left" onClick={() => go("友達")}>
              <h2>友達の輪　›</h2>
              <p>友達登録で回転カード、初取引で REAL BONUS</p>
              <small>
                交流スタンプ {contacts}人 ・ 売買 {p.trades}/{c.trades}回
              </small>
            </button>
          )}
          {p.cards.some((x) => x.code) && (
            <Button onClick={() => go("受け取る")}>取引待ちのQRを表示</Button>
          )}
        </>
      )}
      {tab === "ルーレット" && arcade && (
        <Wheel view={view} now={now} send={send} />
      )}
      {tab === "ビットスロット" && <Slot view={view} send={send} />}
      {tab === "コードバトル" && (
        <Battle
          key={challenge?.id ?? "setup"}
          view={view}
          now={now}
          send={send}
          initialOpponent={battleTarget.id}
          previous={battleTarget.previous}
          register={() => go("友達")}
          scan={() => go("支払う")}
          qr={
            p.matchCode && (
              <div className="text-center">
                <strong>
                  掛け金{" "}
                  {format(
                    p.matchCode.axis === "re"
                      ? cents(p.matchCode.stake)
                      : cents(0, p.matchCode.stake),
                  )}
                </strong>
                <QR mode="duel" code={p.matchCode.code} />
                <Button
                  variant="outline"
                  onClick={() => send("cancel", { code: p.matchCode?.code })}
                >
                  対戦QRを取り消す
                </Button>
              </div>
            )
          }
        />
      )}
      {tab === "支払う" && reader(false)}
      {tab === "ショップ" && (
        <section className="box">
          {arcade && (
            <>
              <h2>みんなのマーケット</h2>
              <p>
                売り手の手数料 {arcade.fee * 100}% ・ 直接QRなら購入者に
                {arcade.cashback * 100}%還元
              </p>
              {!r.listings?.length && (
                <small>
                  出品はまだありません。「受け取る」から出品できます。
                </small>
              )}
              {r.listings?.map((x) => {
                const s = c.skills[x.skill],
                  mine = x.name === p.name,
                  reason = shortage(z, s.trade);
                return (
                  <div key={x.code} className="border-b py-3">
                    <div className="flex items-center gap-3">
                      <Art skill={x.skill} />
                      <div>
                        <b>{s.name}</b>
                        <p>{s.effect}</p>
                        <small>{x.name}さんの出品</small>
                      </div>
                    </div>
                    <Button
                      className="mt-2 w-full"
                      disabled={!mine && !!reason}
                      onClick={() =>
                        send(mine ? "cancel" : "buy", { code: x.code })
                      }
                    >
                      {mine ? "出品を取り消す" : format(s.trade) + "で即購入"}
                    </Button>
                    {!mine && reason && <small>{reason}</small>}
                  </div>
                );
              })}
            </>
          )}
          <h2>マイショップ</h2>
          {(() => {
            const label = shopLabel(p.shop);
            return (
              <div className="market-preview">
                <b>店のタイプ：{label.title}</b>
                <p>{label.summary}</p>
                <small>
                  自分の店にないカードは周囲の人に話しかけて対面購入できます。
                </small>
              </div>
            );
          })()}
          {p.shop.map((id, i) => {
            const s = c.skills[id],
              price = s.shop!,
              left = s.limit - (p.bought[id] ?? 0),
              reason = left ? shortage(z, price) : "購入上限です";
            return (
              <div key={id}>
                {i === 0 || i === 3 ? (
                  <h3>{i ? "あなたの品ぞろえ" : "共通商品"}</h3>
                ) : null}
                <div className="row shop-row">
                  <Art skill={id} size={52} />
                  <div>
                    <b>{s.name}</b>
                    <p>{s.effect}</p>
                    <small>
                      残り{left}回　{reason}
                    </small>
                  </div>
                  <Button
                    disabled={!!reason}
                    onClick={() => send("shop", { skillId: id })}
                  >
                    {format(price)}で購入
                  </Button>
                </div>
              </div>
            );
          })}
        </section>
      )}
      {tab === "ガチャ" && (
        <section className="box">
          <h2>カードガチャ　残り{c.draw.limit - p.draws}回</h2>
          <div className="showcase" aria-hidden="true">
            <Art skill="rotate_p60" size={88} />
            <Art skill="euler" size={100} />
            <Art skill="real_bonus" size={88} />
          </div>
          <Guide
            view={view}
            start={1}
            label={"全" + Object.keys(c.skills).length + "種の効果と確率を見る"}
          />
          <p>
            {Object.entries(c.draw.weights)
              .map(([k, v]) => k + " " + v + "%")
              .join("　")}
          </p>
          <div className="flex gap-2">
            {(["re", "im"] as const).map((a) => (
              <Button
                key={a}
                aria-pressed={axis === a}
                variant={axis === a ? "default" : "outline"}
                onClick={() => choose(a)}
              >
                {c.draw.cost / 100}
                {a === "im" ? "i" : ""}円
              </Button>
            ))}
          </div>
          <Button
            className="w-full"
            disabled={!!drawReason}
            onClick={() => send("draw", { axis })}
          >
            {drawReason || "1枚引く"}
          </Button>
        </section>
      )}
      {(tab === "カード" || tab === "受け取る") && (
        <section className="box">
          <h2>{tab === "カード" ? "所持カード" : "売るカードを選択"}</h2>
          {tab === "カード" && (
            <Guide view={view} start={2} label="カードの組み合わせを試す" />
          )}
          {tab === "カード" && c.fusion && (
            <Button
              className="w-full"
              variant="outline"
              onClick={() => go("合成")}
            >
              Nカードを2枚合成してRにする
            </Button>
          )}
          <label className="flex items-center justify-between">
            並べ替え
            <select value={order} onChange={(e) => sort(e.target.value)}>
              {orderings.map((o) => (
                <option key={o}>{o}</option>
              ))}
            </select>
          </label>
          {!p.cards.length && <p>カードがありません。</p>}
          {stacks(sortedCards(p.cards, order, c), selected).map(
            ({ card: x, count }) => {
              const s = c.skills[x.skill],
                active = card?.id === x.id;
              return (
                <div
                  key={x.id}
                  className="border-t border-slate-100 pt-3 space-y-3"
                >
                  <button
                    aria-expanded={active}
                    className="skill-row"
                    onClick={() => select(active ? "" : x.id)}
                  >
                    <Art skill={x.skill} />
                    <span>
                      <b>{s.name}</b>{" "}
                      {count > 1 && <b className="quantity">×{count}</b>}{" "}
                      <small>{s.rarity}</small>
                      <span className="block text-sm">{s.effect}</span>
                    </span>
                    <b className="text-primary text-sm">
                      {x.code
                        ? r.listings?.some((l) => l.code === x.code)
                          ? "出品中"
                          : "QR表示"
                        : tab === "カード"
                          ? "選択"
                          : format(s.trade)}{" "}
                      ›
                    </b>
                  </button>
                  {active &&
                    (x.code ? (
                      r.listings?.some((l) => l.code === x.code) ? (
                        <>
                          <p>
                            出品中 ・ 手数料{arcade.fee * 100}%控除後{" "}
                            {format(scale(s.trade, 1 - arcade.fee))}
                          </p>
                          <Button
                            onClick={() => send("cancel", { code: x.code })}
                          >
                            出品を取り消す
                          </Button>
                        </>
                      ) : (
                        <>
                          <p>支払い待ち　{format(s.trade)}</p>
                          <QR code={x.code} />
                          <Button
                            variant="outline"
                            onClick={() => send("cancel", { code: x.code })}
                          >
                            QRを取り消す
                          </Button>
                        </>
                      )
                    ) : (
                      <>
                        {tab === "カード" && (
                          <>
                            {x.skill === "euler" && (
                              <label>
                                角度 {degrees}°
                                <input
                                  type="range"
                                  className="w-full"
                                  min={-180}
                                  max={180}
                                  value={degrees}
                                  onChange={(e) => rotate(+e.target.value)}
                                />
                              </label>
                            )}
                            <Outlook
                              z={z}
                              c={c}
                              steps={[{ skill: x.skill, degrees }]}
                              view={view}
                            />
                            <Button
                              onClick={() => {
                                send("use", {
                                  itemId: x.id,
                                  ...(x.skill === "euler"
                                    ? { angle: degrees }
                                    : {}),
                                });
                                select("");
                              }}
                            >
                              使用する
                            </Button>{" "}
                          </>
                        )}
                        <Button
                          variant="outline"
                          onClick={() => send("list", { itemId: x.id })}
                        >
                          売る・QRを作る　{format(s.trade)}
                        </Button>
                        {arcade && (
                          <div className="mt-3 space-y-2">
                            <p>
                              直接QRは手数料なし・買い手に
                              {arcade.cashback * 100}%還元
                            </p>
                            <div className="rounded-xl bg-amber-50 p-3 text-amber-950">
                              <b>
                                マーケット手数料 {arcade.fee * 100}
                                %（売り手負担）
                              </b>
                              <p>
                                販売価格 {format(s.trade)} − 手数料{" "}
                                {format(scale(s.trade, arcade.fee))}
                              </p>
                              <p>
                                入金額 {format(scale(s.trade, 1 - arcade.fee))}
                              </p>
                              <Button
                                onClick={() =>
                                  send("publishCard", { itemId: x.id })
                                }
                              >
                                マーケットに出品
                              </Button>
                            </div>
                          </div>
                        )}
                      </>
                    ))}
                </div>
              );
            },
          )}
        </section>
      )}
      {tab === "合成" && (
        <section className="box">
          <h2>カード合成　残り{c.fusion.limit - (p.fusions ?? 0)}回</h2>
          <p>
            選んだNカード2枚はなくなります。全Rカードから等確率で1枚獲得できます。残高は減りません。
          </p>
          {available.length < 2 && (
            <p>合成には取引待ちではないNカードが2枚必要です。</p>
          )}
          {available.map((x) => (
            <button
              className="skill-row"
              key={x.id}
              aria-pressed={chosen.includes(x.id)}
              disabled={!chosen.includes(x.id) && chosen.length >= 2}
              onClick={() =>
                pick(
                  chosen.includes(x.id)
                    ? chosen.filter((id) => id !== x.id)
                    : [...chosen, x.id],
                )
              }
            >
              <Art skill={x.skill} size={48} />
              <span>{c.skills[x.skill].name}</span>
              <b>{chosen.includes(x.id) ? "✓ 選択中" : "選択"}</b>
            </button>
          ))}
          <Button
            disabled={chosen.length !== 2 || (p.fusions ?? 0) >= c.fusion.limit}
            onClick={() => {
              void send("fuse", { materials: chosen });
              pick([]);
            }}
          >
            2枚を消費して合成
          </Button>{" "}
          <Button variant="outline" onClick={() => go("カード")}>
            戻る
          </Button>
        </section>
      )}
      {tab === "友達" && arcade && (
        <section className="box">
          <h2>ギフト交換</h2>
          <p>
            通常ギフトはどちらかがQRを読むと2人にカード1枚と虚数が届きます。同じ相手とは1回。受取済み{" "}
            {p.gifts?.length ?? 0}/{c.social.limit}組
          </p>
          {p.giftCode ? (
            <>
              <QR mode="gift" code={p.giftCode} />
              <Button
                variant="outline"
                onClick={() => send("cancel", { code: p.giftCode })}
              >
                ギフトQRを取り消す
              </Button>
            </>
          ) : (
            <Button onClick={() => send("gift")}>ギフトQRを見せる</Button>
          )}
          <Button variant="outline" onClick={() => go("支払う")}>
            相手のQRを読む
          </Button>
        </section>
      )}
      {!arcade && tab === "友達" && (
        <>
          <section className="box">
            <h2>友達の輪</h2>
            <p>
              片方が友達QRを見せ、もう片方が下で読み取ります。最後にQRを見せた人が承認してください。
            </p>
            {c.battle && (
              <Button variant="outline" onClick={() => challengeFriend(null)}>
                コードバトルで対戦
              </Button>
            )}
            <p>
              登録特典 ROTATE −60　
              {Math.min(friends.length, c.campaign.registration.limit)}/
              {c.campaign.registration.limit}
            </p>
            <p>
              初取引 REAL BONUS　
              {Math.min(
                friends.filter((f) => f.traded).length,
                c.campaign.trade.limit,
              )}
              /{c.campaign.trade.limit}
            </p>
            {p.invite ? (
              <>
                <QR code={p.invite} friend />
                {p.request && (
                  <>
                    <b>{p.requestName} さんからの申請</b>
                    <Button onClick={() => send("approve", { code: p.invite })}>
                      承認
                    </Button>{" "}
                  </>
                )}
                <Button
                  variant="outline"
                  onClick={() => send("cancel", { code: p.invite })}
                >
                  {p.request ? "拒否" : "取消"}
                </Button>
              </>
            ) : (
              <Button onClick={() => send("invite")}>友達QRを見せる</Button>
            )}
            {!c.social &&
              friends.map((f) => (
                <div key={f.name} className="row">
                  {f.name}
                  <small>{f.traded ? "初取引済み" : "初取引前"}</small>
                </div>
              ))}
          </section>
          {p.applied ? (
            <Button onClick={() => send("withdraw", { code: p.applied })}>
              申請を取り消す
            </Button>
          ) : (
            reader(true)
          )}
          {c.social && (
            <Friends
              duel={challengeFriend}
              view={view}
              now={now}
              send={send}
              sell={(id) => {
                go("受け取る");
                select(id);
              }}
            />
          )}
        </>
      )}
      {tab === "履歴" && <PathLog p={p} />}
      {tab === "その他" && (
        <section className="box">
          <h2>残高の立て直し</h2>
          <p>両成分が0以下で原点以外なら、1回だけ無料で180°回転できます。</p>
          <Button disabled={!eligible} onClick={() => send("emergency")}>
            緊急回転　残り{c.emergency - p.rescues}回
          </Button>
          <Button
            variant="outline"
            onClick={() => {
              go("ホーム");
              setTour(true);
            }}
          >
            使い方をもう一度見る
          </Button>
          <h2>自己破産　残り{c.bankruptcy.limit - p.resets}回</h2>
          <p>
            残高を{format(c.bankruptcy.balance)}に戻し、カードをランダムに
            {c.bankruptcy.cards}枚配布します。
            {c.bankruptcy.resetActions
              ? "ガチャ・購入・売買・合成・スロット・対戦・緊急回転の回数が戻ります。ギフト・市場の受取記録と履歴は残ります。"
              : "利用回数・友達は維持します。"}
          </p>
          {revision === undefined ? (
            <Button
              variant="outline"
              disabled={p.resets >= c.bankruptcy.limit}
              onClick={() => confirmReset(p.rev)}
            >
              自己破産の確認へ
            </Button>
          ) : (
            <>
              <b>
                スコア {magnitude(z).toFixed(2)} →{" "}
                {magnitude(c.bankruptcy.balance)}
              </b>
              <p>
                手持ち{p.cards.length}枚をすべて失い、取引QR{" "}
                {p.cards.filter((x) => x.code).length}件が無効になります。
              </p>
              <Button variant="outline" onClick={() => confirmReset(undefined)}>
                戻る
              </Button>{" "}
              <Button
                onClick={() => {
                  send("bankruptcy", { expectedRevision: revision });
                  confirmReset(undefined);
                }}
              >
                自己破産を確定
              </Button>
            </>
          )}
        </section>
      )}
      {p.letter && (
        <div className={tab === "友達" ? "box text-center" : ""}>
          {/* A modal must stay mounted when the player changes tabs. */}
          <Letter
            replay={tab === "友達"}
            key={p.letter.id}
            letter={p.letter}
            config={c}
          />
        </div>
      )}
      <nav>
        {tabs.map((t) => (
          <button
            key={t}
            data-tour={!c.social && t === "友達" ? "friends" : undefined}
            aria-current={tab === t ? "page" : undefined}
            onClick={() => go(t)}
          >
            <Icon name={t} />
            {arcade && t === "友達" ? "ギフト" : t}
            {t === "友達" &&
            (p.request || signal?.to === p.id || challenge?.receiver === p.id)
              ? " ●"
              : ""}
          </button>
        ))}
      </nav>
    </>
  );
}
