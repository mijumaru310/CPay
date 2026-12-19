"use client";
import Encounter from "@/components/encounter";
import { useState, useEffect } from "react";
import { useParams } from "next/navigation";
import { QRCodeSVG } from "qrcode.react";
import Plane from "@/components/plane";
import { currentAward, nextAward, presenting } from "@/lib/game/model";
import Results, { Ceremony } from "@/components/results";
import { request, message, roomPath } from "@/lib/client";
import type { Balance } from "@/lib/complex";
import { type Room, remaining, clock } from "@/lib/game/model";
import { market } from "@/lib/game/rules";
export default function Display() {
  const { id } = useParams<{ id: string }>();
  const [data, update] = useState<{
      room: Room;
      notices: { at: number; text: string }[];
      points: Balance[];
      sales: number;
      now: number;
    }>(),
    [error, show] = useState("");
  const [now, tick] = useState(0);
  const [busy, setBusy] = useState(false);
  const [problem, report] = useState("");
  async function advance(index: number) {
    if (busy) return;
    setBusy(true);
    report("");
    try {
      await request(
        "admin/games/" + id + "/" + (index ? "advance" : "publish"),
        { index, opId: crypto.randomUUID() },
      );
    } catch (e) {
      report(message(e));
      setBusy(false);
    }
  }
  useEffect(() => {
    let offset: number | undefined,
      lastSync = 0;
    const hand = window.setInterval(() => {
      if (offset !== undefined) tick(performance.now() + offset);
    }, 200);
    let nowFinished = false;
    let active = true,
      timer: number;
    async function sync() {
      try {
        const next = await request<NonNullable<typeof data>>(
          "admin/games/" + id + "/display",
        );
        if (next.room.next && !next.room.published) {
          location.replace("/display/" + next.room.next);
          return;
        }
        const instant = performance.now();
        if (
          offset === undefined ||
          instant - lastSync >= 30000 ||
          Math.abs(instant + offset - next.now) > 1200
        ) {
          offset = next.now - instant;
          lastSync = instant;
          tick(next.now);
        }
        nowFinished =
          next.room.status === "FINISHED" &&
          (!next.room.published || presenting(next.room));
        update(next);
        setBusy(false);
        show("");
      } catch (e) {
        show(message(e));
      }
      if (active) timer = window.setTimeout(sync, nowFinished ? 800 : 4000);
    }
    void sync();
    return () => {
      active = false;
      clearTimeout(timer);
      clearInterval(hand);
    };
  }, [id]);
  if (error || !data) return <p>{error || "読み込み中…"}</p>;
  const r = data.room;
  const stage = r.stage ?? 0;
  const m =
    r.status === "RUNNING"
      ? market(r.config.initial, r.start, r.end, now, r.config)
      : null;
  const joinUrl =
    typeof window !== "undefined" ? location.origin + roomPath(id) : "";
  return (
    <main className="max-w-6xl mx-auto px-6 py-4 text-3xl">
      <b className="text-primary text-5xl">ℂ Pay</b>
      {r.published && presenting(r) ? (
        <Ceremony award={currentAward(r.published, stage)} />
      ) : r.published ? (
        <Results result={r.published} />
      ) : r.status === "FINISHED" ? (
        <section className="champions mt-4 grid place-content-center min-h-[44svh]">
          <p className="text-xl">試合終了　参加者 {r.count} 人</p>
          <h2>発表待ち</h2>
        </section>
      ) : (
        <div className="grid grid-cols-2 gap-8 items-center mt-4">
          <div className="space-y-6">
            <strong className="text-7xl block">
              {r.status === "WAITING" ? "参加受付中" : clock(remaining(r, now))}
            </strong>
            <div className="flex gap-8">
              <p>参加者 {r.count} 人</p>
              <p>取引 {data.sales} 件</p>
            </div>
            <Encounter room={r} now={now} />
            {m && data.notices.length > 0 && (
              <div
                aria-live="polite"
                className="rounded-xl bg-indigo-950 p-4 text-white text-2xl"
              >
                {
                  data.notices[Math.floor(now / 4000) % data.notices.length]
                    .text
                }
              </div>
            )}
            {m && (
              <div className="bg-slate-100 rounded-2xl p-5 space-y-2 text-2xl">
                <div className="flex items-center justify-between gap-2">
                  <b>
                    第{m.index + 1}市場　目標 {m.target}°
                  </b>
                  <span className="text-xl text-slate-600">
                    あと {clock(Math.ceil((m.until - now) / 1000))}
                  </span>
                </div>
                {m.fever && (
                  <p className="text-primary font-bold">
                    🔥 ラスト90秒 ボーナス2倍！
                  </p>
                )}
                <p className="text-xl text-slate-600">
                  次回ターゲット：
                  {m.next === null ? "終了まで維持" : m.next + "°"}
                </p>
              </div>
            )}
            {(r.status === "WAITING" || r.status === "RUNNING") && joinUrl && (
              <div className="flex items-center gap-5 bg-white border border-slate-200 rounded-2xl p-4 w-fit">
                <QRCodeSVG size={156} marginSize={2} value={joinUrl} />
                <div className="text-xl space-y-1">
                  <b className="block text-2xl">
                    {r.status === "RUNNING" ? "途中参加QR" : "参加QR"}
                  </b>
                  <p className="text-slate-600">スマホで読み取って参加</p>
                </div>
              </div>
            )}
          </div>
          <Plane
            size={560}
            points={data.points}
            target={m?.target}
            justRange={r.config.market.justRange}
          />
        </div>
      )}
      {r.status === "FINISHED" && (!r.published || presenting(r)) && (
        <div className="flex flex-col items-center gap-2 mt-4 text-xl">
          {!stage && (
            <p>
              全時間で集計します。範囲を絞る場合は管理画面から開始してください。
            </p>
          )}
          <button
            type="button"
            disabled={busy}
            className="rounded-full bg-primary text-white font-bold px-8 py-4 disabled:opacity-60"
            onClick={() => void advance(stage)}
          >
            {busy ? "同期中…" : nextAward(r.published, stage)}
          </button>
          {problem && <p role="alert">{problem}</p>}
        </div>
      )}
    </main>
  );
}
