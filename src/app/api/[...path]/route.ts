import { NextRequest, NextResponse } from "next/server";
import {
  authorize,
  check,
  create,
  db,
  Failure,
  hash,
  join,
  login,
  manage,
  state,
  token,
  type Input,
} from "@/lib/firebase/store";
import { deleteRoom } from "@/lib/firebase/delete-room";
import { action, lookup } from "@/lib/firebase/actions";
import { totalTrades, type Room } from "@/lib/game/model";
export const runtime = "nodejs";
const respond = (data: unknown, status = 200) =>
  NextResponse.json(data, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
async function handler(req: NextRequest) {
  try {
    const parts = req.nextUrl.pathname.slice(5).split("/");
    const admin = parts[0] === "admin";
    if (admin) parts.shift();
    const [base, id = "", kind = ""] = parts;
    const post = req.method === "POST";
    if (post) {
      const origin = req.headers.get("origin");
      const local = /^(localhost|127[.]0[.]0[.]1)(:[0-9]+)?$/.test(
        req.headers.get("host") ?? "",
      );
      const expected =
        process.env.CPAY_ORIGIN ??
        (local ? req.nextUrl.protocol + "//" : "https://") +
          req.headers.get("host");
      check(
        origin === expected &&
          req.headers.get("content-type")?.startsWith("application/json"),
        "送信元を確認してください",
        403,
      );
    }
    const b = post
      ? ((await req.json()) as Input & { password?: string })
      : { opId: "" };
    const cookie = (name: string, value: string) => {
      const response = respond({ ok: true });
      response.cookies.set(name, value, {
        httpOnly: true,
        sameSite: "lax",
        secure: req.nextUrl.protocol === "https:" || !!process.env.K_SERVICE,
        path: "/",
        maxAge: value ? 43200 : 0,
      });
      return response;
    };
    if (admin) {
      if (base === "login" && post)
        return cookie(
          "cpay_admin",
          await login(typeof b.password === "string" ? b.password : ""),
        );
      const session = await authorize(
        req.cookies.get("cpay_admin")?.value ?? "",
      );
      if (base === "logout" && post) {
        await session.delete();
        return cookie("cpay_admin", "");
      }
      check(base === "games", "不明な操作です", 404);
      if (!id) {
        if (post) return respond(await create(b));
        const limit = Number(req.nextUrl.searchParams.get("limit") ?? 100);
        check(
          Number.isSafeInteger(limit) && limit >= 1 && limit <= 100000,
          "表示件数が不正です",
          400,
        );
        const list = await db()
          .collection("games")
          .orderBy("created", "desc")
          .limit(limit)
          .get();
        return respond(
          list.docs.map((doc) => {
            const { id, status, created, start, end, next, count, published } =
              doc.data() as Room;
            return {
              id,
              deleting: !!doc.get("deleting"),
              status,
              created,
              start,
              end,
              next,
              count,
              published: !!published,
            };
          }),
        );
      }
      if (post && kind === "delete" && parts.length === 3)
        return respond(
          await deleteRoom(id, b as Parameters<typeof deleteRoom>[1]),
        );
      if (post) return respond(await manage(id, kind, b));
      const query = req.nextUrl.searchParams;
      const data = await state(
        id,
        "",
        kind === "display" ? "display" : true,
        query.has("from") ? Number(query.get("from")) : undefined,
        query.has("to") ? Number(query.get("to")) : undefined,
      );
      if (kind === "display")
        return respond({
          now: data.now,
          room: data.room,
          notices: (data.players ?? [])
            .flatMap((p) =>
              p.history
                .filter((e) => e.notice && data.now - e.at < 30000)
                .map((e) => ({ at: e.at, text: p.name + "さんが" + e.notice })),
            )
            .sort((a, b) => b.at - a.at),
          points: data.players?.map((p) => p.balance),
          sales:
            (data.players ?? []).reduce((s, p) => s + totalTrades(p), 0) / 2,
        });
      return respond(data);
    }
    check(base === "games", "試合が必要です", 404);
    const session = req.cookies.get("cpay_player")?.value;
    if (post && kind === "session")
      return cookie("cpay_player", session || token());
    check(session, "参加情報を確認してください", 401);
    const pid = hash(session);
    if (!post && kind === "state") return respond(await state(id, pid));
    if (post && kind === "join") return respond(await join(id, pid, b));
    if (post && kind === "lookup")
      return respond(await lookup(id, pid, b.code ?? ""));
    if (post) return respond(await action(id, pid, kind, b));
    throw new Failure("該当しません", 404);
  } catch (error) {
    if (error instanceof Failure)
      return respond({ message: error.message }, error.status);
    if (error instanceof SyntaxError)
      return respond({ message: "入力が不正です" }, 400);
    if (error instanceof Error && /^[一-龠ぁ-んァ-ヶ]/.test(error.message))
      return respond({ message: error.message }, 409);
    console.error(
      "Cpay request failed",
      error instanceof Error ? error.name : "error",
    );
    return respond(
      { message: "サーバーに接続できません。通信状況を確認してください" },
      503,
    );
  }
}
export { handler as GET, handler as POST };
