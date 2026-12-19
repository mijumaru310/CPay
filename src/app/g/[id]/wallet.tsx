"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { request, RequestError, message, roomPath } from "@/lib/client";
import { phase } from "@/lib/game/wheel";
import { type View } from "@/lib/game/model";
import { format, magnitude, cents, shortage } from "@/lib/complex";
import { Reveal, Splash } from "@/components/reveal";
import { prepareSound, play, soundOn } from "@/lib/sound";
import type { Skill } from "@/config/skills";
import Dashboard from "./dashboard";
import Guide from "@/components/guide";
import Lobby from "@/components/lobby";
import PathLog from "@/components/path-log";
import Results, { Ceremony } from "@/components/results";

export default function Wallet({ id }: { id: string }) {
  const root = "games/" + id + "/",
    key = "pending-" + id;
  const [unavailable, setUnavailable] = useState(false);
  const [view, update] = useState<View>(),
    [notice, setNotice] = useState({ text: "" }),
    [busy, lock] = useState(false),
    [nickname, name] = useState("");
  const [acquired, reveal] = useState<{
    skill: Skill;
    silent: boolean;
    axis?: "re" | "im";
    id: string;
  }>();
  const [closed, dismiss] = useState("");
  const [homeKey, goHome] = useState(0);
  const [sound, setSound] = useState(true);
  const announced = useRef(false);
  const note = notice.text;
  const notify = useCallback((text: string) => setNotice({ text }), []);
  useEffect(() => {
    if (!notice.text || busy) return;
    const timer = setTimeout(() => setNotice({ text: "" }), 5000);
    return () => clearTimeout(timer);
  }, [notice, busy]);
  const polling = useRef(2400);
  const sending = useRef(false),
    sequence = useRef(0),
    seen = useRef(-1);
  const refresh = useCallback(async () => {
    const seq = ++sequence.current;
    const data = await request<View>(root + "state");
    if (seq !== sequence.current) return;
    if (data.room.next && data.me) {
      location.replace(roomPath(data.room.next));
      return;
    }
    if (data.me) {
      if (data.me.rev < seen.current) return;
      if (
        data.me.rev > seen.current &&
        !sending.current &&
        (seen.current >= 0 || !!data.me.history[0]?.peer)
      )
        notify(data.me.history[0]?.text ?? "");
      seen.current = data.me.rev;
    }
    if (
      (data.award?.key === "champion" || data.room.published) &&
      !announced.current
    ) {
      announced.current = true;
      play("victory");
    }
    polling.current =
      data.room.status === "FINISHED" && !data.room.published
        ? 850
        : data.me?.matchCode || data.me?.live
          ? 650
          : 2400;
    if (data.me && data.room.status === "RUNNING" && data.room.config.arcade) {
      const t = phase(data.room, data.now);
      const next = t.open ? t.close : t.draw;
      if (t.valid && next > data.now)
        polling.current = Math.min(polling.current, next - data.now + 80);
    }
    update(data);
  }, [root, notify]);
  const dispatch = useCallback(
    async (kind?: string, params: object = {}) => {
      if (sending.current) return;
      const pending = sessionStorage.getItem(key);
      if (!pending && !kind) return;
      sequence.current++;
      sending.current = true;
      lock(true);
      const op = pending
        ? JSON.parse(pending)
        : { kind, body: { ...params, opId: crypto.randomUUID() } };
      sessionStorage.setItem(key, JSON.stringify(op));
      try {
        const result = await request<{ text?: string; acquired?: Skill }>(
          root + op.kind,
          op.body,
        );
        sessionStorage.removeItem(key);
        notify(result.text ?? "");
        if (result.acquired)
          reveal({
            skill: result.acquired,
            silent: !!pending,
            axis: op.kind === "draw" ? op.body.axis : undefined,
            id: op.body.opId,
          });
        if (
          !pending &&
          [
            "buy",
            "shop",

            "use",
            "claim",
            "spin",
            "battleSolo",
            "battleAccept",
          ].includes(op.kind)
        )
          play(op.kind);
      } catch (e) {
        if (e instanceof RequestError && e.status < 500) {
          sessionStorage.removeItem(key);
          notify(e.message);
        } else notify("通信結果を確認中です。自動で再接続します");
      } finally {
        await refresh().catch(() => notify("再接続しています"));
        sending.current = false;
        lock(!!sessionStorage.getItem(key));
      }
    },
    [key, root, refresh, notify],
  );
  useEffect(() => {
    let stopped = false,
      ready = false,
      timer: number,
      running = false;
    async function poll() {
      if (running || stopped) return;
      running = true;
      clearTimeout(timer);
      try {
        if (!ready) {
          const prepare = () => request(root + "session", {});
          if (navigator.locks)
            await navigator.locks.request("cpay-session", prepare);
          else await prepare();
          ready = true;
        }
        if (sessionStorage.getItem(key)) await dispatch();
        else if (!sending.current) await refresh();
      } catch (e) {
        if (
          e instanceof RequestError &&
          (e.status === 404 || e.status === 410)
        ) {
          stopped = true;
          update(undefined);
          setUnavailable(true);
          return;
        }
        notify(message(e));
      } finally {
        running = false;
        if (!stopped) timer = window.setTimeout(poll, polling.current);
      }
    }
    const settings = window.setTimeout(() => setSound(soundOn()), 0);
    void poll();
    window.addEventListener("online", poll);
    document.addEventListener("visibilitychange", poll);
    return () => {
      clearTimeout(settings);
      stopped = true;
      clearTimeout(timer);
      window.removeEventListener("online", poll);
      document.removeEventListener("visibilitychange", poll);
    };
  }, [key, root, refresh, dispatch, notify]);
  if (unavailable)
    return (
      <main className="mx-auto max-w-lg p-6">
        <section className="box">
          <h1>この試合は利用できません</h1>
          <p>
            試合が削除されたか、参加リンクが無効です。主催者に新しい参加QRを確認してください。
          </p>
        </section>
      </main>
    );
  const me = view?.me,
    r = view?.room;
  const cost = r?.config.draw.cost ?? 0;
  const fee = acquired?.axis === "im" ? cents(0, cost) : cents(cost);
  const left = Math.max(0, (r?.config.draw.limit ?? 0) - (me?.draws ?? 0));
  return (
    <main className="wallet" onClickCapture={prepareSound}>
      <Splash
        key={me && r?.status === "RUNNING" ? "start" : "open"}
        start={!!me && r?.status === "RUNNING"}
      />
      {acquired && r?.status === "RUNNING" && (
        <Reveal
          pullId={acquired.id}
          skill={acquired.skill}
          silent={acquired.silent}
          again={
            acquired.axis && me
              ? {
                  left,
                  cost: format(fee),
                  balance: format(me.balance),
                  reason: busy
                    ? "抽選結果を確認中…"
                    : !left
                      ? "上限に達しました"
                      : shortage(me.balance, fee) || "",
                  draw: () => {
                    if (!busy && left && !shortage(me.balance, fee)) {
                      notify("");
                      void dispatch("draw", { axis: acquired.axis });
                    }
                  },
                }
              : undefined
          }
          config={r.config}
          close={() => reveal(undefined)}
        />
      )}
      <header className="brand">
        {me && r?.status === "RUNNING" ? (
          <button
            className="min-h-11 cursor-pointer"
            type="button"
            aria-label="ℂ Pay ホームへ戻る"
            onClick={() => {
              dismiss(me?.duelResult ?? "");
              goHome((n) => n + 1);
              window.scrollTo(0, 0);
            }}
          >
            <b>ℂ Pay</b>
          </button>
        ) : (
          <b>ℂ Pay</b>
        )}
        <span>{me?.name || "ゲーム内通貨"}</span>
        <Guide view={view} compact />
        <button
          className="sound"
          aria-label="決済音"
          aria-pressed={sound}
          onClick={() => {
            try {
              localStorage.setItem("cpay-audio", sound ? "off" : "on");
            } catch {
              return;
            }
            setSound(!sound);
            if (!sound) {
              prepareSound();
              play("shop");
            }
          }}
        >
          音 {sound ? "ON" : "OFF"}
        </button>
      </header>
      {note && (
        <div
          role="status"
          className={
            note.startsWith("購入　") || note.includes("から購入　")
              ? "notice paid"
              : "notice"
          }
          key={note}
        >
          <span>{note}</span>
          <button aria-label="通知を閉じる" onClick={() => notify("")}>
            ×
          </button>
        </div>
      )}
      <fieldset disabled={busy} className="min-w-0">
        {!view || !r ? (
          <p className="box">試合情報を取得中…</p>
        ) : !me ? (
          <form
            className="box"
            onSubmit={(e) => {
              e.preventDefault();
              dispatch("join", { nickname });
            }}
          >
            <h1>お金に、虚数という選択肢を。</h1>
            <p>
              原点から一番遠い人が優勝。カードで残高を回転させ、市場を狙おう。
            </p>
            {r.status !== "FINISHED" ? (
              <>
                {r.status === "RUNNING" && (
                  <p>途中参加できます。終了時刻はほかの人と同じです。</p>
                )}
                <label>
                  ニックネーム
                  <input
                    required
                    maxLength={32}
                    className="block w-full mt-2"
                    value={nickname}
                    onChange={(e) => name(e.target.value)}
                  />
                </label>
                <Button className="w-full">試合に参加する</Button>
                <small>復帰には同じブラウザとCookieが必要です。</small>
              </>
            ) : (
              <p>この試合の新規参加は終了しました。</p>
            )}
          </form>
        ) : r.status === "WAITING" ? (
          <Lobby name={me.name} room={r} />
        ) : view.award ? (
          <Ceremony key={view.award.stage} award={view.award} />
        ) : r.status === "FINISHED" ? (
          <section className="box">
            <h1>試合終了</h1>
            <p>最終残高　{format(me.balance)}</p>
            <strong>スコア　{magnitude(me.balance).toFixed(2)}</strong>
            {r.published ? (
              <>
                <h2>
                  {r.published.rows.some((p) => p.name === me.name)
                    ? "あなたは " +
                      r.published.rows.find((p) => p.name === me.name)?.rank +
                      " 位"
                    : "この集計期間は参加前です"}
                </h2>
                <Results result={r.published} />
              </>
            ) : (
              <p>順位の発表をお待ちください。</p>
            )}
            <PathLog p={me} />
          </section>
        ) : (
          <Dashboard
            closed={closed}
            dismiss={dismiss}
            key={homeKey}
            view={view}
            send={dispatch}
          />
        )}
      </fieldset>
    </main>
  );
}
