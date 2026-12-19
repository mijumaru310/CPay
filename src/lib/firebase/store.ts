import { getApps, initializeApp } from "firebase-admin/app";
import {
  getFirestore,
  type Transaction,
  type DocumentReference,
} from "firebase-admin/firestore";
import {
  createHash,
  randomBytes,
  randomInt,
  randomUUID,
  timingSafeEqual,
} from "node:crypto";
import { publicQuiz, quizFor } from "./quiz";
import { settle, flush } from "./settle";
import { game } from "../../config/game";
import {
  type Room,
  type Player,
  standings,
  presenting,
  currentAward,
} from "../game/model";
import { shopIds } from "../game/campaign";

export const hash = (v: string) => createHash("sha256").update(v).digest("hex");
export const token = () => randomBytes(32).toString("hex");
export function db() {
  if (
    process.env.NODE_ENV !== "production" &&
    !process.env.FIRESTORE_EMULATOR_HOST
  )
    throw Error("Emulator required");
  return getFirestore(getApps()[0] ?? initializeApp());
}
export class Failure extends Error {
  constructor(
    message: string,
    public status = 409,
  ) {
    super(message);
  }
}
export function check(ok: unknown, message: string, status = 409): asserts ok {
  if (!ok) throw new Failure(message, status);
}
export function roomRef(id: string) {
  check(/^[a-zA-Z0-9]{20}$/.test(id), "試合IDが不正です", 400);
  return db().collection("games").doc(id);
}
export async function login(password: string) {
  const secret = process.env.CPAY_ADMIN_PASSWORD;
  check(secret, "管理者パスワードが未設定です", 403);
  const ref = db().doc("adminLimits/login");
  const valid = timingSafeEqual(
    Buffer.from(hash(secret)),
    Buffer.from(hash(password)),
  );
  await db().runTransaction(async (tx) => {
    const data = (await tx.get(ref)).data(),
      now = Date.now();
    const count = data && now < data.until ? data.count : 0;
    check(count < 10, "しばらく待って再試行してください", 429);
    tx.set(ref, {
      until: count ? data!.until : now + 60000,
      count: valid ? 0 : count + 1,
    });
  });
  check(valid, "パスワードを確認してください", 401);
  const key = token();
  await db()
    .doc("adminSessions/" + hash(key))
    .create({ until: Date.now() + 12 * 3600000 });
  return key;
}
export async function authorize(key: string) {
  check(key, "管理者ログインが必要です", 401);
  const ref = db().doc("adminSessions/" + hash(key));
  check(
    ((await ref.get()).data()?.until ?? 0) > Date.now(),
    "ログイン期限が切れました",
    401,
  );
  return ref;
}
export type Input = {
  stakes?: import("../complex").Balance[];
  opId: string;
  nickname?: string;
  seconds?: number;
  from?: number;
  to?: number;
  skillId?: string;
  itemId?: string;
  axis?: string;
  angle?: number;
  index?: number;
  code?: string;
  expectedRevision?: number;
  answers?: number[];
  stake?: number;
  opponent?: string;
  quizId?: string;
  challengeId?: string;
  materials?: string[];
};
export async function once<T extends object>(
  ref: DocumentReference,
  body: Input,
  kind: string,
  run: (tx: Transaction) => Promise<T>,
) {
  check(
    typeof body.opId === "string" && /^[\da-f-]{36}$/i.test(body.opId),
    "操作IDが不正です",
    400,
  );
  const digest = hash(kind + JSON.stringify(body, Object.keys(body).sort()));
  return db().runTransaction(
    async (tx) => {
      const saved = (await tx.get(ref)).data();
      if (saved) {
        check(saved.digest === digest, "操作IDが別の処理で使用済みです");
        return saved.result as T;
      }
      const result = await run(tx);
      tx.create(ref, { digest, result, at: Date.now() });
      return result;
    },
    { maxAttempts: 12 },
  );
}
function waiting(id: string, seconds: number): Room {
  check(
    Number.isSafeInteger(seconds) &&
      seconds > 0 &&
      Number.isSafeInteger(seconds * 1000 + Date.now()),
    "試合時間が不正です",
    400,
  );
  return {
    id,
    seconds,
    status: "WAITING",
    created: Date.now(),
    start: 0,
    end: 0,
    next: "",
    published: null,
    count: 0,
    config: game,
  };
}
export async function create(body: Input) {
  const ref = db().collection("games").doc();
  return once(
    db().doc("adminReceipts/" + hash(body.opId ?? "")),
    body,
    "create",
    async (tx) => {
      tx.create(ref, waiting(ref.id, body.seconds ?? game.seconds));
      return { id: ref.id };
    },
  );
}
export function initial(id: string, name: string, r: Room): Player {
  return {
    id,
    name,
    balance: r.config.initial,
    cards: r.config.initialCards.map((skill) => ({ skill, id: randomUUID() })),
    shop: [],
    bought: {},
    draws: 0,
    trades: 0,
    claims: [],
    rescues: 0,
    resets: 0,
    rev: 0,
    history: [],
    friends: {},
    invite: "",
    request: "",
    requestName: "",
    applied: "",
  };
}
export async function readRoom(tx: Transaction, ref: DocumentReference) {
  const room = (await tx.get(ref)).data() as Room | undefined;
  check(room, "試合が見つかりません", 404);
  check(!room.deleting, "この試合は削除中です", 410);
  return room;
}
export function receipt(ref: DocumentReference, actor: string, op: string) {
  return ref.collection("operationReceipts").doc(hash(actor + ":" + op));
}
export async function join(id: string, pid: string, body: Input) {
  const ref = roomRef(id);
  return once(receipt(ref, pid, body.opId), body, "join", async (tx) => {
    const room = await readRoom(tx, ref);
    const player = ref.collection("players").doc(pid);
    if ((await tx.get(player)).exists) return { id };
    const late = room.status === "RUNNING";
    check(
      room.status === "WAITING" || (late && Date.now() < room.end),
      "参加受付は終了しました",
    );
    const name =
      typeof body.nickname === "string"
        ? body.nickname.normalize("NFKC").trim()
        : "";
    check(name && name.length <= 32, "名前は1〜32文字で入力してください", 400);
    const key = ref.collection("names").doc(hash(name));
    check(!(await tx.get(key)).exists, "この名前は使用されています");
    const participant = initial(pid, name, room);
    if (late) {
      const taken = new Set(
        (await players(tx, ref)).map((p) => p.shop.join(",")),
      );
      const deck = shopIds(randomInt, room.config);
      participant.shop =
        deck.find((row) => !taken.has(row.join(","))) ?? deck[0];
      participant.joinedAt = Date.now();
      check(participant.joinedAt < room.end, "参加受付は終了しました");
    }
    tx.create(key, { pid });
    tx.create(player, participant);
    tx.update(ref, { count: room.count + 1 });
    return { id };
  });
}
export async function players(tx: Transaction, ref: DocumentReference) {
  return (await tx.get(ref.collection("players"))).docs.map(
    (d) => d.data() as Player,
  );
}
export async function manage(id: string, action: string, b: Input) {
  const ref = roomRef(id);
  return once(receipt(ref, "admin", b.opId), b, action, async (tx) => {
    const r = await readRoom(tx, ref);
    if (action === "advance") {
      check(
        r.status === "FINISHED" &&
          r.published &&
          r.stage &&
          presenting(r) &&
          r.stage === b.index,
        "発表の進行状況をご確認ください",
      );
      tx.update(ref, { stage: r.stage + 1 });
      return { id };
    }
    if (action === "restart" && r.next) return { id: r.next };
    const all = await players(tx, ref);
    const now = Date.now();
    if (action === "start") {
      check(r.status === "WAITING", "すでに開始しました");
      let deck = shopIds(randomInt, r.config);
      for (const p of all) {
        if (!deck.length) deck = shopIds(randomInt, r.config);
        tx.update(ref.collection("players").doc(p.id), { shop: deck.pop()! });
      }
      tx.update(ref, {
        start: now,
        end: now + r.seconds * 1000,
        status: "RUNNING",
      });
    } else if (action === "finish" || action === "restart") {
      check(r.status !== "WAITING", "開始前です");
      if (r.status === "RUNNING") {
        const end = Math.min(
          r.end,
          Math.max(
            now,
            r.start + 1,
            ...all.map((p) => (p.history[0]?.at ?? p.joinedAt ?? 0) + 1),
          ),
        );
        if (r.config.arcade) settle(tx, ref, { ...r, end }, all, now, true);
        tx.update(ref, { status: "FINISHED", end });
        tx.create(
          ref.collection("results").doc("final"),
          standings({ ...r, end }, all, r.start, end),
        );
      }
      if (action === "restart") {
        const child = db().collection("games").doc();
        const next = { ...waiting(child.id, r.seconds), count: all.length };
        tx.create(child, next);
        tx.update(ref, { next: child.id });
        for (const p of all) {
          tx.create(
            child.collection("players").doc(p.id),
            initial(p.id, p.name, next),
          );
          tx.create(child.collection("names").doc(hash(p.name)), { pid: p.id });
        }
        return { id: child.id };
      }
    } else if (action === "publish") {
      check(
        r.status === "FINISHED" && !r.published,
        "この試合は公開できません",
      );
      const published = standings(r, all, b.from ?? r.start, b.to ?? r.end);
      tx.update(ref, { published, stage: 1 });
      tx.create(ref.collection("results").doc("published"), published);
    } else throw new Failure("操作が不正です", 400);
    return { id };
  });
}
export async function state(
  id: string,
  pid: string,
  admin: boolean | "display" = false,
  from?: number,
  to?: number,
) {
  const ref = roomRef(id);
  const room = (await ref.get()).data() as Room | undefined;
  check(room, "試合が見つかりません", 404);
  check(!room.deleting, "この試合は削除中です", 410);
  if (room.status === "RUNNING" && Date.now() >= room.end) {
    await manage(id, "finish", { opId: hash("timeout:" + id).slice(0, 36) });
    return stateAfterEnd(id, pid, admin, from, to);
  }
  if (await flush(ref, room, Date.now()))
    return stateAfterEnd(id, pid, admin, from, to);
  return project(room, ref, pid, admin, from, to);
}
async function stateAfterEnd(
  id: string,
  pid: string,
  admin: boolean | "display",
  from?: number,
  to?: number,
) {
  const ref = roomRef(id);
  const room = (await ref.get()).data() as Room | undefined;
  check(room && !room.deleting, "試合が見つかりません", 404);
  return project(room, ref, pid, admin, from, to);
}
async function project(
  room: Room,
  ref: DocumentReference,
  pid: string,
  admin: boolean | "display",
  from?: number,
  to?: number,
) {
  const col = ref.collection("players");
  if (admin) {
    if (admin === "display" && room.status === "FINISHED")
      return { room, now: Date.now() };
    const all = (await col.get()).docs.map((d) => d.data() as Player);
    const preview =
      room.status === "FINISHED"
        ? standings(room, all, from ?? room.start, to ?? room.end)
        : undefined;
    return { room, players: all, preview, now: Date.now() };
  }
  const me = (await col.doc(pid).get()).data() as Player | undefined;
  const award =
    me && room.published && room.stage && presenting(room)
      ? currentAward(room.published, room.stage)
      : undefined;
  return {
    award,
    room: me
      ? award
        ? { ...room, published: null }
        : room
      : {
          ...room,
          published: null,
          encounter: undefined,
          landing: undefined,
          wheel: undefined,
          lastWheel: undefined,
          listings: undefined,
          deadlines: undefined,
        },
    me,
    quiz:
      me && room.status === "RUNNING" && room.config.battle
        ? publicQuiz(
            quizFor(
              room.id,
              pid,
              me.battles ?? 0,
              !!room.config.battle.expanded,
            ),
          )
        : undefined,
    now: Date.now(),
  };
}
