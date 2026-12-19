"use client";
import { totalTrades } from "@/lib/game/model";
import { useEffect, useState, useCallback, useRef } from "react";
import { QRCodeSVG } from "qrcode.react";
import { Button } from "@/components/ui/button";
import { nextAward, presenting } from "@/lib/game/model";
import Results from "@/components/results";
import Plane from "@/components/plane";
import { request, RequestError, message, jst, roomPath } from "@/lib/client";
import { type Room, type View, clock, remaining } from "@/lib/game/model";
import { format, magnitude, rank } from "@/lib/complex";
import { game } from "@/config/game";

type Summary = Pick<
  Room,
  "id" | "created" | "status" | "start" | "end" | "count" | "next" | "deleting"
> & { published: boolean };
export default function Admin() {
  const [auth, login] = useState(false),
    [list, setList] = useState<Summary[]>([]),
    [id, select] = useState("");
  const [password, secret] = useState(""),
    [duration, seconds] = useState(game.seconds);
  const [error, show] = useState(""),
    [busy, lock] = useState(false),
    [data, update] = useState<View>();
  const [from, start] = useState(0),
    [to, end] = useState<number>();
  const [limit, setLimit] = useState(100);
  const [target, confirmDelete] = useState<Summary>();
  const [suffix, setSuffix] = useState("");
  const [deletedNotice, report] = useState("");
  const removing = useRef(false);
  const seq = useRef(0);
  async function erase() {
    if (!target || removing.current || suffix !== target.id.slice(-4)) return;
    removing.current = true;
    lock(true);
    seq.current++;
    show("");
    report("");
    try {
      const response = await request<{ deleted: boolean }>(
        "admin/games/" + target.id + "/delete",
        {
          created: target.created,
          status: target.status,
          count: target.count,
          published: target.published,
          next: target.next,
          confirmId: suffix,
        },
        120000,
      );
      if (!response.deleted) throw new Error();
      setList((rows) => rows.filter((x) => x.id !== target.id));
      choose("");
      report("試合 " + target.id + " を完全に削除しました。");
    } catch (e) {
      confirmDelete(undefined);
      show(
        e instanceof RequestError && e.status < 500
          ? e.message
          : "削除の完了を確認できません。試合一覧で状態を確認し、削除中と表示されたら再試行してください。",
      );
    } finally {
      removing.current = false;
      lock(false);
    }
  }
  const refresh = useCallback(async () => {
    if (removing.current) return;
    const n = ++seq.current;
    try {
      const all = await request<Summary[]>("admin/games?limit=" + limit);
      if (seq.current !== n) return;
      login(true);
      setList(all);
      if (!id) {
        if (deletedNotice) return;
        const recent = all.find((x) => !x.next && x.status === "FINISHED");
        if (recent) select(recent.id);
        return;
      }
      const info = all.find((g) => g.id === id);
      if (!info) {
        select("");
        update(undefined);
        confirmDelete(undefined);
        return;
      }
      if (info.deleting) {
        update(undefined);
        return;
      }
      const filter =
        info.status === "FINISHED"
          ? "?from=" +
            (info.start + from * 1000) +
            "&to=" +
            (to === undefined ? info.end : info.start + to * 1000)
          : "";
      const result = await request<View>(
        "admin/games/" + id + "/monitor" + filter,
      );
      if (seq.current === n) update(result);
    } catch (e) {
      if (seq.current !== n) return;
      if (e instanceof RequestError && e.status === 401) {
        login(false);
        confirmDelete(undefined);
        update(undefined);
        setList([]);
      } else show(message(e));
    }
  }, [id, from, to, limit, deletedNotice]);
  useEffect(() => {
    let active = true,
      handle: number;
    const run = async () => {
      await refresh();
      if (active && auth) handle = window.setTimeout(run, 2500);
    };
    void run();
    return () => {
      active = false;
      clearTimeout(handle);
    };
  }, [refresh, auth]);
  function choose(next: string) {
    seq.current++;
    confirmDelete(undefined);
    setSuffix("");
    report("");
    select(next);
    start(0);
    end(undefined);
    update(undefined);
    show("");
  }
  async function act(kind: string, params: object = {}) {
    lock(true);
    show("");
    const path =
      kind === "login" || kind === "logout"
        ? kind
        : kind === "create"
          ? "games"
          : "games/" + id + "/" + kind;
    const body = { ...params, opId: crypto.randomUUID() };
    try {
      const post = () => request<{ id?: string }>("admin/" + path, body);
      const result = await post().catch((e) => {
        if (kind !== "login" && !(e instanceof RequestError)) return post();
        throw e;
      });
      if (kind === "logout") {
        login(false);
        choose("");
        setList([]);
        return;
      }
      if (kind === "login") {
        login(true);
        secret("");
      }
      if (result.id && result.id !== id) choose(result.id);
      else await refresh();
    } catch (e) {
      show(message(e));
    } finally {
      lock(false);
    }
  }
  const r = data?.room,
    preview = data?.preview,
    people = data?.players ?? [];
  const url = id ? location.origin + roomPath(id) : "";
  const length = r ? (r.end - r.start) / 1000 : 0;
  const valid =
    r &&
    from >= 0 &&
    from < (to ?? length) &&
    (to ?? length) <= length &&
    Number.isInteger(from) &&
    Number.isInteger(to ?? 0);
  const ready =
    valid &&
    preview &&
    preview.from === r.start + 1000 * from &&
    preview.to === (to === undefined ? r.end : r.start + to * 1000);
  return (
    <main className="mx-auto max-w-6xl p-4 pb-12">
      <header className="flex items-center justify-between my-5">
        <h1>
          <span className="text-primary">ℂ Pay</span>　ゲーム管理
        </h1>
        {auth && (
          <Button
            disabled={busy}
            variant="outline"
            onClick={() => act("logout")}
          >
            ログアウト
          </Button>
        )}
      </header>
      {deletedNotice && (
        <p role="status" className="box text-teal-800 break-all">
          {deletedNotice}
        </p>
      )}
      {error && (
        <p role="alert" className="notice" onClick={() => show("")}>
          {error}
        </p>
      )}
      <fieldset disabled={busy}>
        {!auth ? (
          <form
            className="box max-w-sm mx-auto"
            onSubmit={(e) => {
              e.preventDefault();
              act("login", { password });
            }}
          >
            <h2>管理者ログイン</h2>
            <input
              className="w-full"
              type="password"
              required
              autoComplete="current-password"
              aria-label="パスワード"
              value={password}
              onChange={(e) => secret(e.target.value)}
            />
            <Button>ログイン</Button>
          </form>
        ) : (
          <div className="grid gap-4 md:grid-cols-[300px_1fr] items-start">
            <aside>
              <form
                className="box"
                onSubmit={(e) => {
                  e.preventDefault();
                  act("create", { seconds: duration });
                }}
              >
                <h2>新しい試合</h2>
                <label>
                  制限時間　
                  <input
                    type="number"
                    min="1"
                    className="w-24"
                    value={duration}
                    onChange={(e) => seconds(+e.target.value)}
                  />{" "}
                  秒
                </label>
                <Button>試合を作成</Button>
              </form>
              <section className="box">
                <h2>試合を選択</h2>
                {list.map((g) => (
                  <button
                    key={g.id}
                    className={
                      "cursor-pointer text-left rounded-xl p-3 block w-full " +
                      (g.id === id ? "bg-red-50 text-primary" : "bg-slate-50")
                    }
                    onClick={() => choose(g.id)}
                  >
                    <b>
                      {g.deleting
                        ? "削除中・再試行可"
                        : g.next
                          ? "中断・再試合あり"
                          : g.published
                            ? "発表済み"
                            : g.status === "WAITING"
                              ? "待機中"
                              : g.status === "RUNNING"
                                ? "開催中"
                                : "終了"}{" "}
                      ・ {g.count}人
                    </b>
                    <small className="block">
                      {jst(g.start || g.created)}
                      {g.end ? " 〜 " + jst(g.end) : ""}
                    </small>
                    <small>{g.id}</small>
                  </button>
                ))}
                {list.length === limit && (
                  <Button
                    variant="outline"
                    onClick={() => setLimit(limit + 100)}
                  >
                    以前の試合を表示
                  </Button>
                )}
              </section>
            </aside>
            <div className="min-w-0">
              {list.find((g) => g.id === id)?.deleting ? (
                <section className="box">
                  削除処理中です。中断した場合は下のボタンから再開できます。
                </section>
              ) : r && data ? (
                <>
                  <section className="box">
                    <div className="flex flex-wrap items-center justify-between">
                      <h2>
                        {r.count}人 ・{" "}
                        {r.status === "WAITING"
                          ? "待機中"
                          : r.status === "RUNNING"
                            ? clock(remaining(r, data.now))
                            : "試合終了"}
                      </h2>
                      <a
                        target="_blank"
                        rel="noreferrer"
                        className="text-primary font-bold"
                        href={"/display/" + id}
                      >
                        投影画面を開く ↗
                      </a>
                    </div>
                    {r.status !== "FINISHED" && (
                      <>
                        <h3>
                          {r.status === "WAITING" ? "参加用QR" : "途中参加用QR"}
                        </h3>
                        <QRCodeSVG
                          aria-label="参加用QR"
                          size={220}
                          marginSize={4}
                          value={url}
                        />
                        {["localhost", "127.0.0.1"].includes(
                          location.hostname,
                        ) && (
                          <small className="block">
                            このPC専用のURLです。別の端末からは参加できません。
                          </small>
                        )}
                        <a href={url} className="block break-all text-blue-700">
                          {url}
                        </a>
                        {r.status === "WAITING" && (
                          <Button onClick={() => act("start")}>
                            ゲーム開始
                          </Button>
                        )}
                      </>
                    )}
                    {r.status === "RUNNING" && (
                      <Button
                        variant="outline"
                        onClick={() =>
                          confirm("現在の残高で試合を終了しますか？") &&
                          act("finish")
                        }
                      >
                        強制終了
                      </Button>
                    )}
                    {r.status !== "WAITING" && !r.next && (
                      <Button
                        variant="outline"
                        onClick={() =>
                          confirm(
                            r.count +
                              "人の名前だけを引き継ぎ、全資産・交流記録・回数を初期化して別の試合を作りますか？",
                          ) && act("restart")
                        }
                      >
                        新しい試合でやり直す
                      </Button>
                    )}
                    {r.next && (
                      <Button onClick={() => choose(r.next)}>
                        再試合に移動
                      </Button>
                    )}
                  </section>
                  {r.status === "FINISHED" && (
                    <section className="box">
                      <h2>結果発表</h2>
                      {r.published ? (
                        <>
                          {presenting(r) ? (
                            <Button
                              onClick={() => act("advance", { index: r.stage })}
                            >
                              {nextAward(r.published, r.stage)}
                            </Button>
                          ) : null}
                          <Results result={r.published} />
                        </>
                      ) : (
                        <>
                          <p>
                            {jst(r.start)}{" "}
                            からの経過秒数で指定します。順位は終了時点の残高、取引・移動距離・最大増分
                            {r.config.skillMaster ? "・使用カードの種類数" : ""}
                            は区間内で集計します。
                          </p>
                          <div className="flex gap-2 items-center flex-wrap">
                            開始
                            <input
                              aria-label="開始秒"
                              type="number"
                              className="w-24"
                              min={0}
                              value={from}
                              onChange={(e) => {
                                start(+e.target.value);
                                show("");
                              }}
                            />
                            終了
                            <input
                              aria-label="終了秒"
                              type="number"
                              className="w-24"
                              min={1}
                              value={to ?? ""}
                              placeholder={String(length)}
                              onChange={(e) => {
                                end(
                                  e.target.value === ""
                                    ? undefined
                                    : +e.target.value,
                                );
                                show("");
                              }}
                            />
                            <Button
                              variant="outline"
                              onClick={() => {
                                start(0);
                                end(undefined);
                                show("");
                              }}
                            >
                              全時間
                            </Button>
                          </div>
                          {ready ? (
                            <>
                              <Results result={preview} />
                              <Button
                                onClick={() =>
                                  confirm(
                                    "この集計で最初の賞を発表しますか？ 開始後は集計範囲を変更できません。",
                                  ) &&
                                  act("publish", {
                                    from: preview.from,
                                    to: preview.to,
                                  })
                                }
                              >
                                この集計で結果発表を始める
                              </Button>
                            </>
                          ) : (
                            <p>
                              {valid ? "集計中…" : "区間を確認してください"}
                            </p>
                          )}
                        </>
                      )}
                    </section>
                  )}
                  <section className="box">
                    <h2>
                      参加者 ・ 取引{" "}
                      {people.reduce((n, p) => n + totalTrades(p), 0) / 2}件
                    </h2>
                    <Plane points={people.map((p) => p.balance)} />
                    {rank(people).map((p) => (
                      <div
                        key={p.id}
                        className="border-t border-slate-100 pt-3"
                      >
                        <b>
                          {p.rank}位　{p.name}　{format(p.balance)} ・{" "}
                          {magnitude(p.balance).toFixed(2)}点
                        </b>
                        <p>
                          ガチャ {p.draws}回 ・ 累計売買 {totalTrades(p)}回 ・
                          破産 {p.resets}回
                        </p>
                        <small>
                          {p.cards
                            .map((x) => r.config.skills[x.skill].name)
                            .join(" / ")}
                        </small>
                      </div>
                    ))}
                  </section>
                </>
              ) : (
                <section className="box">
                  左の一覧から試合を選んでください。
                </section>
              )}
              {list
                .filter((g) => g.id === id && g.status !== "RUNNING")
                .map((g) => (
                  <section
                    key={g.id}
                    className="box border border-red-200"
                    aria-label="試合履歴の削除"
                  >
                    <h2>試合履歴の削除</h2>
                    <p>
                      {jst(g.created)} 作成 ・ {g.count}人 ・{" "}
                      {g.status === "WAITING"
                        ? "待機中"
                        : g.published
                          ? "発表済み"
                          : "終了済み"}
                    </p>
                    <p className="break-all font-mono">
                      {g.id.slice(0, -4)}
                      <b className="text-red-700 underline">{g.id.slice(-4)}</b>
                    </p>
                    {!target ? (
                      <Button
                        variant="outline"
                        className="text-red-700"
                        onClick={() => {
                          confirmDelete(g);
                          setSuffix("");
                          show("");
                        }}
                      >
                        {g.deleting ? "削除を再試行" : "この試合を削除"}
                      </Button>
                    ) : (
                      <form
                        className="space-y-3"
                        onSubmit={(e) => {
                          e.preventDefault();
                          void erase();
                        }}
                      >
                        <p className="font-bold text-red-800">
                          この試合の参加者・取引・カード・QR・結果をデータベースから完全に削除します。元に戻せません。
                        </p>
                        <p>
                          この試合の参加リンクは使えなくなります。別の試合や、やり直しで作った試合は残ります。
                        </p>
                        <label className="block">
                          確認のため試合IDの末尾4文字「{target.id.slice(-4)}
                          」を入力
                          <input
                            autoComplete="off"
                            autoCapitalize="none"
                            spellCheck={false}
                            maxLength={4}
                            className="block mt-2 w-full"
                            value={suffix}
                            onChange={(e) => setSuffix(e.target.value)}
                          />
                        </label>
                        <div className="flex flex-wrap gap-2">
                          <Button
                            type="button"
                            variant="outline"
                            onClick={() => confirmDelete(undefined)}
                          >
                            キャンセル
                          </Button>
                          <Button
                            type="submit"
                            disabled={suffix !== target.id.slice(-4)}
                          >
                            {busy ? "削除中…" : "完全に削除する"}
                          </Button>
                        </div>
                      </form>
                    )}
                  </section>
                ))}
            </div>
          </div>
        )}
      </fieldset>
    </main>
  );
}
