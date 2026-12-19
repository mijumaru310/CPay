import { type Config } from "../../config/game";
import { type Skill } from "../../config/skills";
import { type Balance, rank, magnitude } from "../complex";
export type Card = { id: string; skill: Skill; code?: string };
export type Entry = {
  usedSkill?: Skill;
  at: number;
  before: Balance;
  after: Balance;
  text: string;
  peer?: string;
  marketHit?: boolean;
  notice?: string;
  gamble?: boolean;
};
export type Prompt = { lang?: string; code: string; choices: string[] };
export type Quiz = { id: string; questions: Prompt[] };
export type Challenge = {
  id: string;
  sender: string;
  receiver: string;
  axis: "re" | "im";
  stake: number;
  until: number;
  quiz: Quiz;
};
export type DuelResult = {
  id: string;
  score: number;
  opponent: number;
  name: string;
  delta: Balance;
  review: {
    lang?: string;
    code: string;
    answer: string;
    selected: string;
    why: string;
  }[];
};
export type Live = {
  id: string;
  other: string;
  name: string;
  until: number;
  quiz: Quiz;
  stake: number;
  axis: "re" | "im";
  answers?: number[];
  draft?: number[];
  sequence?: number;
};
export type Player = {
  duelResult?: string;
  giftCode?: string;
  gifts?: string[];
  matchCode?: { code: string; stake: number; axis: "re" | "im" };
  live?: Live;
  joinedAt?: number;
  spins?: number;
  lastSpin?: { bits: string; delta: number };
  battles?: number;
  fusions?: number;
  challenge?: Challenge | null;
  lastBattle?: DuelResult;
  id: string;
  name: string;
  balance: Balance;
  cards: Card[];
  shop: Skill[];
  bought: Partial<Record<Skill, number>>;
  draws: number;
  trades: number;
  claims: number[];
  rescues: number;
  resets: number;
  rev: number;
  history: Entry[];
  wishes?: Skill[];
  signal?: { id: string; from: string; to: string; until: number };
  letter?: { id: string; name: string; amount: number; skill: Skill };
  friends: Record<
    string,
    { name: string; traded: boolean; wishes?: Skill[]; paired?: boolean }
  >;
  invite: string;
  request: string;
  requestName: string;
  applied: string;
};
export function totalTrades(player: Player) {
  return player.history.filter((e) => !!e.peer).length;
}
export type Standing = {
  skillCount?: number;
  name: string;
  balance: Balance;
  rank: number;
  distance?: number;
  leap?: number;
  contacts: number;
  marketHits?: number;
  gambleCount?: number;
};
export type Result = {
  skillMaster?: boolean;
  from: number;
  to: number;
  sales: number;
  rows: Standing[];
};
export type Room = {
  stage?: number;
  encounter?: {
    index: number;
    target: number;
    pairs: { a: string; b: string }[];
  };
  wheel?: {
    round: number;
    bets: { name: string; stakes: Balance[] }[];
    winner?: number;
  };
  landing?: { round: number; winner: number };
  lastWheel?: { round: number; winner: number };
  listings?: { code: string; name: string; skill: Skill }[];
  deadlines?: Record<string, number>;
  deleting?: boolean;
  id: string;
  status: "WAITING" | "RUNNING" | "FINISHED";
  count: number;
  created: number;
  start: number;
  end: number;
  seconds: number;
  next: string;
  config: Config;
  published: Result | null;
};
export type View = {
  award?: ReturnType<typeof currentAward>;
  room: Room;
  now: number;
  me?: Player;
  quiz?: Quiz;
  players?: Player[];
  preview?: Result;
};
export function standings(
  room: Room,
  players: Player[],
  from: number,
  to: number,
): Result {
  if (
    !Number.isSafeInteger(from) ||
    !Number.isSafeInteger(to) ||
    from < room.start ||
    to > room.end ||
    from >= to
  )
    throw Error("集計区間を確認してください");
  let sales = 0;
  const rows = players
    .filter((p) => p.joinedAt === undefined || p.joinedAt < to)
    .map((p) => {
      const history = p.history.filter((e) => e.at < to);
      const inRange = history.filter((e) => e.at >= from);
      const trades = inRange.filter((e) => e.peer);
      sales += trades.length;
      return {
        name: p.name,
        balance: history[0]?.after ?? room.config.initial,
        distance:
          Math.round(
            inRange.reduce(
              (sum, e) =>
                sum +
                Math.hypot(e.after.re - e.before.re, e.after.im - e.before.im),
              0,
            ),
          ) / 100,
        leap:
          Math.round(
            100 *
              Math.max(
                0,
                ...inRange.map((e) => magnitude(e.after) - magnitude(e.before)),
              ),
          ) / 100,
        ...(room.config.skillMaster
          ? {
              skillCount: new Set(
                inRange.flatMap((e) => (e.usedSkill ? [e.usedSkill] : [])),
              ).size,
            }
          : {}),
        contacts: new Set(trades.map((e) => e.peer)).size,
        marketHits: inRange.filter((e) => e.marketHit).length,
        gambleCount: inRange.filter((e) => e.gamble).length,
      };
    });
  return {
    ...(room.config.skillMaster ? { skillMaster: true } : {}),
    from,
    to,
    sales: sales / 2,
    rows: rank(rows),
  };
}
export function remaining(room: Room, now: number) {
  return Math.max(0, Math.ceil((room.end - now) / 1000));
}
export function clock(seconds: number) {
  return Math.floor(seconds / 60) + ":" + String(seconds % 60).padStart(2, "0");
}

const titles = {
  leap: "一度に一番増やしたで賞",
  distance: "たくさん移動したで賞",
  skillCount: "スキルマスター賞",
  champion: "優勝",
};
export function awardOrder(result: Result) {
  return result.skillMaster
    ? (["leap", "distance", "skillCount", "champion"] as const)
    : (["leap", "distance", "champion"] as const);
}
export function currentAward(result: Result, stage: number) {
  const order = awardOrder(result);
  const key = order[stage - 1];
  const base = { stage, key, total: order.length, title: titles[key] };
  const rows = result.rows;
  if (key === "champion") {
    const top = rows.filter((x) => x.rank === 1);
    return {
      ...base,
      winners: top.map((x) => x.name).join("・") || "該当なし",
      detail: top.length ? magnitude(top[0].balance).toFixed(2) + " pt" : "",
    };
  }
  const best = Math.max(0, ...rows.map((x) => x[key] ?? 0));
  return {
    ...base,
    winners: best
      ? rows
          .filter((x) => x[key] === best)
          .map((x) => x.name)
          .join("・")
      : "該当なし",
    detail:
      key === "skillCount"
        ? "使用カード " + best + "種類"
        : key === "leap"
          ? "最大アップ +" + best.toFixed(2) + "点"
          : "総移動 " + best.toFixed(2),
  };
}
export function nextAward(result: Result | null, stage = 0) {
  if (!result) return "結果発表を始める";
  const key = awardOrder(result)[stage];
  return key ? "次へ　" + titles[key] : "総合ランキングを表示";
}
export function presenting(room: Room) {
  return (
    !!room.published &&
    !!room.stage &&
    room.stage <= awardOrder(room.published).length
  );
}
