import { randomBytes, randomUUID, randomInt } from "node:crypto";
import {
  check,
  Failure,
  once,
  receipt,
  roomRef,
  readRoom,
  players,
  type Input,
} from "./store";
import { type Player, type Card, type Challenge } from "../game/model";
import { add, cents, format, pay, scale } from "../complex";
import { type Skill } from "../../config/skills";
import { draw, apply, market, slotSpin } from "../game/rules";
import { grade, publicQuiz, quizFor, resolveBattle } from "./quiz";
import { total, phase, payout } from "../game/wheel";
import { finishDuel, flush, due } from "./settle";
import { encounter, eventBonus } from "../game/encounter";
import { reward } from "../game/campaign";

type Offer = {
  publicSale?: boolean;
  mode?: "gift" | "duel";
  sellerId: string;
  name: string;
  skill: Skill | null;
  item: string;
  state: "OPEN" | "SOLD" | "CANCELLED";
  applicant?: string;
};
export function validCode(code: unknown): asserts code is string {
  check(
    typeof code === "string" && /^[A-F0-9]{12}$/.test(code),
    "コードを確認してください",
    400,
  );
}
export async function lookup(id: string, pid: string, code: string) {
  validCode(code);
  const ref = roomRef(id);
  check(
    (await ref.collection("players").doc(pid).get()).exists,
    "参加が必要です",
    403,
  );
  const room = (await ref.get()).data();
  check(room?.status === "RUNNING" && Date.now() < room.end, "開催時間外です");
  const offer = (await ref.collection("listings").doc(code).get()).data() as
    Offer | undefined;
  check(offer?.state === "OPEN", "利用できないコードです");
  check(offer.sellerId !== pid, "自分のコードは使えません");
  return { name: offer.name, skill: offer.skill, mode: offer.mode };
}
export async function action(
  id: string,
  pid: string,
  kind: string,
  b: Input,
  clock: () => number = Date.now,
) {
  const ref = roomRef(id),
    people = ref.collection("players"),
    offers = ref.collection("listings");
  const snapshot = (await ref.get()).data();
  if (snapshot?.config?.arcade)
    await flush(ref, snapshot as import("../game/model").Room, clock());
  const rolls = Array.from(
    { length: 8 },
    () => randomInt(100000000) / 100000000,
  );
  const generated = randomBytes(6).toString("hex").toUpperCase();
  return once(receipt(ref, pid, b.opId), b, kind, async (tx) => {
    const room = await readRoom(tx, ref),
      c = room.config;
    const me = (await tx.get(people.doc(pid))).data() as Player | undefined;
    check(me, "参加が必要です", 403);
    if (c.arcade)
      check(
        ![
          "invite",
          "request",
          "withdraw",
          "approve",
          "reject",
          "wish",
          "signal",
          "sync",
          "stopSignal",
          "battleInvite",
          "battleAccept",
          "battleCancel",
        ].includes(kind),
        "この試合ではQRを使ってください",
      );
    else
      check(
        !["gift", "duel", "takeGift", "joinDuel", "answer"].includes(kind),
        "新しい試合でご利用ください",
      );
    check(
      !me.live || kind === "answer" || kind === "draft",
      "対戦終了までお待ちください",
    );
    const controlled = [
      "takeGift",
      "joinDuel",
      "buy",
      "cancel",
      "request",
      "approve",
      "reject",
      "withdraw",
    ];
    let offer: Offer | undefined, peer: Player | undefined;
    if (controlled.includes(kind)) {
      validCode(b.code);
      offer = (await tx.get(offers.doc(b.code))).data() as Offer | undefined;
      check(offer, "コードが無効です");
      check(
        offer.state === "OPEN",
        offer.state === "SOLD" ? "成立済みです" : "取消済みです",
      );
      const owner = offer.sellerId === pid;
      check(
        owner === ["cancel", "approve", "reject"].includes(kind),
        "このコードは利用できません",
      );
      const other = owner ? offer.applicant : offer.sellerId;
      if (other)
        peer = (await tx.get(people.doc(other))).data() as Player | undefined;
    }
    if (kind === "answer") {
      check(
        me.live && me.live.id === b.challengeId && !me.live.answers,
        "対戦は終了または回答済みです",
      );
      peer = (await tx.get(people.doc(me.live.other))).data() as Player;
      check(peer?.live?.id === me.live.id, "対戦が終了しました");
    }
    const match = me.challenge;
    const responding = kind === "battleAccept" || kind === "battleCancel";
    const matches = ref.collection("challenges");
    let submission: number[] | undefined;
    if (responding) {
      check(match && match.id === b.challengeId, "招待を確認してください");
      const target = match.sender === pid ? match.receiver : match.sender;
      peer = (await tx.get(people.doc(target))).data() as Player | undefined;
      check(peer && peer.challenge?.id === match.id, "招待が終了しました");
      if (kind === "battleAccept")
        submission = (await tx.get(matches.doc(match.id))).data()?.answers;
    } else if (kind === "battleInvite") {
      check(
        typeof b.opponent === "string" &&
          b.opponent !== pid &&
          Object.hasOwn(me.friends, b.opponent),
        "登録した友達を選んでください",
      );
      peer = (await tx.get(people.doc(b.opponent))).data() as
        Player | undefined;
      check(peer && peer.friends[pid], "友達が見つかりません");
    }
    if (["signal", "sync", "stopSignal"].includes(kind)) {
      check(
        c.social &&
          typeof b.opponent === "string" &&
          b.opponent !== pid &&
          Object.hasOwn(me.friends, b.opponent),
        "友達を選んでください",
      );
      peer = (await tx.get(people.doc(b.opponent))).data() as
        Player | undefined;
      check(peer && Object.hasOwn(peer.friends, pid), "友達を確認できません");
    }
    const at = clock();
    check(
      room.status === "RUNNING" && at >= room.start && at < room.end,
      "開催時間外です",
    );
    check(!due(room, at), "精算中です。もう一度お試しください");
    if (kind === "draft") {
      const live = me.live;
      check(
        c.battle?.duelGain &&
          live &&
          live.id === b.challengeId &&
          !live.answers &&
          live.until > at,
        "回答時間が終了しました",
      );
      check(
        typeof b.index === "number" &&
          Number.isSafeInteger(b.index) &&
          b.index > (live.sequence ?? 0),
        "新しい回答が保存済みです",
      );
      grade(quizFor(id, live.id, 0, !!c.battle.expanded), b.answers, true);
      tx.update(people.doc(pid), {
        "live.draft": b.answers,
        "live.sequence": b.index,
      });
      return { text: "保存済み", code: "", revision: me.rev, acquired: null };
    }
    let spectators: Player[] = [];
    const unlist = (codes: string[]) => {
      if (room.listings?.some((x) => codes.includes(x.code)))
        tx.update(ref, {
          listings: room.listings.filter((x) => !codes.includes(x.code)),
        });
    };
    const before = me.balance,
      otherBefore = peer?.balance;
    const give = (p: Player, skill: Skill) => {
      p.cards.push({ id: randomUUID(), skill });
      return c.skills[skill].name;
    };
    const getCard = (p: Player, item?: string) => {
      const card = p.cards.find((x) => x.id === item);
      check(card, "カードを所持していません");
      return card;
    };
    const remove = (p: Player, card: Card) => {
      p.cards = p.cards.filter((x) => x.id !== card.id);
    };
    const change = (code: string, fields: Partial<Offer>) =>
      tx.update(offers.doc(code), fields);
    let text = "",
      otherText = "",
      code = "";
    let acquired: Skill | null = null;
    let usedSkill: Skill | undefined;
    let marketHit = false;
    let gamble = false;
    switch (kind) {
      case "bet": {
        check(c.arcade, "新しい試合でご利用ください");
        const t = phase(room, at),
          n = c.arcade.labels.length;
        check(
          t.open &&
            b.index === t.index &&
            (room.landing?.round ?? -1) < t.index &&
            (room.lastWheel?.round ?? -1) < t.index,
          "この回の受付は終了しました",
        );
        check(
          Array.isArray(b.stakes) && b.stakes.length === n,
          "掛け先を確認してください",
        );
        const stakes = b.stakes.map((s) => {
          check(
            s &&
              Number.isSafeInteger(s.re) &&
              Number.isSafeInteger(s.im) &&
              s.re >= 0 &&
              s.im >= 0,
            "掛け金を確認してください",
          );
          return cents(s.re, s.im);
        });
        const sum = total(stakes);
        check(sum.re || sum.im, "掛け金を入力してください");
        me.balance = pay(before, sum);
        const bets = room.wheel?.round === t.index ? room.wheel.bets : [];
        const existing = bets.find((x) => x.name === me.name);
        if (existing)
          existing.stakes = existing.stakes.map((s, i) => add(s, stakes[i]));
        else bets.push({ name: me.name, stakes });
        (existing?.stakes ?? stakes).forEach((s, i) =>
          add(me.balance, payout(c.arcade, s, i)),
        );
        tx.update(ref, {
          wheel: { round: t.index, bets },
          deadlines: { ...room.deadlines, wheel: t.draw },
        });
        text =
          "ルーレット 第" +
          (t.index + 1) +
          "回　" +
          stakes
            .flatMap((s, i) =>
              s.re || s.im ? [c.arcade.labels[i] + " に " + format(s)] : [],
            )
            .join(" / ");
        gamble = true;
        break;
      }
      case "duel":
      case "gift": {
        code = generated;
        if (kind === "gift") {
          check(!me.giftCode, "ギフトQR発行済みです");
          me.giftCode = code;
          text = "ギフトQR発行";
        } else {
          check(!me.matchCode, "対戦QR発行済みです");
          check(
            (b.axis === "re" || b.axis === "im") &&
              b.stake &&
              c.battle.stakes.includes(b.stake) &&
              me.balance[b.axis] >= b.stake * c.battle.divisor,
            "掛け金を確認してください",
          );
          check(
            (me.battles ?? 0) < c.battle.limit && at + c.arcade.duel < room.end,
            "戦数または残り時間が足りません",
          );
          me.matchCode = { code, axis: b.axis, stake: b.stake };
          text = "対戦QR発行";
        }
        tx.create(offers.doc(code), {
          sellerId: pid,
          name: me.name,
          mode: kind,
          skill: null,
          item: "",
          state: "OPEN",
        });
        break;
      }
      case "takeGift": {
        check(
          peer && offer?.mode === "gift" && peer.giftCode === b.code,
          "ギフトQRを確認してください",
        );
        const current = encounter(room, at);
        const pair =
          current && !current.paired(me.name) && !current.paired(peer.name);
        const ordinary =
          !(me.gifts ?? []).includes(peer.id) &&
          [me, peer].every((p) => (p.gifts?.length ?? 0) < c.social.limit);
        const amount =
          c.social.bonuses[Math.floor(rolls[0] * c.social.bonuses.length)];
        const gift = (p: Player, q: Player, i: number) => {
          const list = (p.gifts ??= []);
          check(!list.includes(q.id), "この相手とは受取済みです");
          check(list.length < c.social.limit, "ギフトの受取上限です");
          list.push(q.id);
          const skill = draw(rolls[i], rolls[i + 1], c);
          p.balance = add(p.balance, cents(0, amount));
          p.letter = { id: b.opId, name: q.name, skill, amount };
          return (
            q.name +
            "さんから " +
            give(p, skill) +
            " と " +
            format(cents(0, amount)) +
            " を受け取りました"
          );
        };
        if (!pair || ordinary) {
          text = gift(me, peer, 1);
          otherText = gift(peer, me, 3);
        }
        if (pair) {
          const { event } = current;
          event.pairs.push({ a: me.name, b: peer.name });
          const reached = event.pairs.length === event.target;
          if (reached) {
            const otherId = peer.id;
            spectators = (await players(tx, ref)).filter(
              (p) => p.id !== pid && p.id !== otherId,
            );
          }
          tx.update(ref, { encounter: event });
          const rewardPair = (p: Player, name: string) => {
            const bonus = eventBonus(p.balance, c.encounter, true, reached);
            p.balance = add(p.balance, bonus);
            return (
              name +
              "さんとペア成立" +
              (reached ? "・全体目標達成" : "") +
              (c.encounter.points
                ? " ＋" +
                  (c.encounter.pair + (reached ? c.encounter.group : 0)) / 100 +
                  "pt（変化 " +
                  format(bonus) +
                  "）"
                : " ＋" + format(bonus))
            );
          };
          text = [text, rewardPair(me, peer.name)].filter(Boolean).join(" ／ ");
          otherText = [otherText, rewardPair(peer, me.name)]
            .filter(Boolean)
            .join(" ／ ");
        }
        break;
      }
      case "joinDuel": {
        check(
          peer &&
            offer?.mode === "duel" &&
            peer.matchCode &&
            peer.matchCode.code === b.code &&
            !peer.live,
          "対戦QRを確認してください",
        );
        const { axis, stake } = peer.matchCode;
        const until = at + c.arcade.duel;
        check(until < room.end, "残り時間が足りません");
        const key = randomUUID(),
          quiz = publicQuiz(quizFor(id, key, 0, !!c.battle.expanded));
        for (const [p, q] of [
          [me, peer],
          [peer, me],
        ]) {
          check((p.battles ?? 0) < c.battle.limit, "対戦上限です");
          check(
            p.balance[axis] >= stake * c.battle.divisor,
            "掛け金に対して残高が足りません",
          );
          if (p.matchCode) {
            change(p.matchCode.code, {
              state: p === me ? "CANCELLED" : "SOLD",
            });
            delete p.matchCode;
          }
          p.live = {
            id: key,
            other: q.id,
            name: q.name,
            until,
            axis,
            stake,
            quiz,
          };
        }
        tx.update(ref, { deadlines: { ...room.deadlines, [key]: until } });
        text = peer.name + "さんと対戦開始";
        otherText = me.name + "さんと対戦開始";
        break;
      }
      case "answer": {
        const v = me.live;
        check(v && peer?.live && v.until > at, "回答時間が終了しました");
        grade(quizFor(id, v.id, 0, !!c.battle.expanded), b.answers);
        v.answers = b.answers!;
        if (!peer.live.answers) {
          text = "回答済み・相手の回答待ち";
          break;
        }
        finishDuel(room, me, peer, at);
        tx.update(ref, { deadlines: room.deadlines });
        for (const p of [me, peer]) tx.set(people.doc(p.id), p);
        tx.create(ref.collection("transactions").doc(), {
          at,
          kind,
          opId: b.opId,
          actorIds: [pid, peer.id],
          changes: [me.history[0], peer.history[0]],
        });
        return { text: me.history[0].text, code, revision: me.rev, acquired };
      }
      case "wish": {
        check(
          c.social &&
            typeof b.skillId === "string" &&
            Object.hasOwn(c.skills, b.skillId),
          "カードを選んでください",
        );
        const skill = b.skillId as Skill;
        const list = me.wishes ?? [];
        const remove = list.includes(skill);
        check(remove || list.length < c.social.wishes, "リストがいっぱいです");
        me.wishes = remove ? list.filter((x) => x !== skill) : [...list, skill];
        for (const friend of Object.keys(me.friends))
          tx.update(people.doc(friend), {
            ["friends." + pid + ".wishes"]: me.wishes,
          });
        text =
          c.skills[skill].name +
          (remove ? " をリストから外しました" : " を友達に共有しました");
        break;
      }
      case "signal":
      case "stopSignal":
      case "sync": {
        check(peer && c.social, "協力相手を確認してください");
        const rules = c.social;
        const link = me.signal;
        if (kind !== "signal") {
          check(
            link &&
              link.id === b.challengeId &&
              link.id === peer.signal?.id &&
              link.until > at,
            "合図が終了しています",
          );
          delete me.signal;
          delete peer.signal;
          if (kind === "stopSignal") {
            text = "合図を終了しました";
            otherText = me.name + "さんとの合図が終了しました";
            break;
          }
          check(
            link.to === pid && link.from === peer.id,
            "相手の返事を待ってください",
          );
        }
        for (const [p, q] of [
          [me, peer],
          [peer, me],
        ]) {
          check(!p.friends[q.id].paired, "このペアは協力済みです");
          check(
            Object.values(p.friends).filter((f) => f.paired).length <
              rules.limit,
            "協力できる組数の上限です",
          );
          check(!p.signal || p.signal.until <= at, "別の合図が進行中です");
        }
        if (kind === "signal") {
          me.signal = peer.signal = {
            id: randomUUID(),
            from: pid,
            to: peer.id,
            until: Math.min(room.end, at + rules.ttl),
          };
          text = peer.name + "さんに合図を送りました";
          otherText = me.name + "さんから協力の合図！";
        } else {
          const amount =
            rules.bonuses[Math.floor(rolls[0] * rules.bonuses.length)];
          const deliver = (p: Player, q: Player, n: number) => {
            const skill = draw(rolls[n], rolls[n + 1], c);
            give(p, skill);
            p.friends[q.id].paired = true;
            p.balance = add(p.balance, cents(0, amount));
            p.letter = { id: link!.id, name: q.name, amount, skill };
            return (
              q.name +
              "さんと協力成功　＋" +
              amount / 100 +
              "i円 ・ " +
              c.skills[skill].name
            );
          };
          text = deliver(me, peer, 1);
          otherText = deliver(peer, me, 3);
        }
        break;
      }
      case "spin": {
        const s = c.slot,
          n = me.spins ?? 0,
          stake = b.stake;
        check(s && n <= s.limit, "スロットの上限です");
        check(b.index === n, "結果を確認してからもう一度お試しください");
        check(
          typeof stake === "number" &&
            (n === 0
              ? stake === 0
              : s.stakes.includes(stake) && stake * s.divisor <= before.im),
          "掛け金を確認してください",
        );
        const result = slotSpin(rolls[0], stake, c);
        me.lastSpin = result;
        me.balance = add(before, cents(0, result.delta));
        me.spins = n + 1;
        gamble = true;
        text =
          "ビットスロット " +
          result.bits +
          "　" +
          (result.delta > 0 ? "＋" : "") +
          format(cents(0, result.delta));
        break;
      }
      case "fuse": {
        check(
          c.fusion && (me.fusions ?? 0) < c.fusion.limit,
          "合成回数の上限です",
        );
        const pair = b.materials;
        check(
          Array.isArray(pair) && pair.length === 2 && pair[0] !== pair[1],
          "異なる2枚を選んでください",
        );
        const inputs = pair.map((i) => getCard(me, i));
        check(
          inputs.every((x) => !x.code && c.skills[x.skill].rarity === "N"),
          "取引待ちではないNカードを選んでください",
        );
        const pool = (Object.keys(c.skills) as Skill[]).filter(
          (k) => c.skills[k].rarity === "R",
        );
        acquired = pool[Math.floor(rolls[0] * pool.length)];
        for (const card of inputs) remove(me, card);
        me.fusions = (me.fusions ?? 0) + 1;
        text = "合成　" + give(me, acquired);
        break;
      }
      case "battleCancel": {
        check(match && peer, "招待がありません");
        me.challenge = null;
        peer.challenge = null;
        tx.delete(matches.doc(match.id));
        text = otherText =
          "コードバトルの招待を終了しました。残高の変更はありません";
        break;
      }
      case "battleSolo":
      case "battleInvite":
      case "battleAccept": {
        const rules = c.battle;
        check(rules, "新しい試合でご利用ください");
        const accept = kind === "battleAccept";
        if (accept)
          check(
            match && match.receiver === pid && match.until > at && peer,
            "この招待には回答できません",
          );
        else check(!match || match.until <= at, "招待中です");
        const axis = accept ? match?.axis : b.axis,
          stake = accept ? match?.stake : b.stake;
        check(
          (axis === "re" || axis === "im") &&
            typeof stake === "number" &&
            rules.stakes.includes(stake),
          "掛け金を選んでください",
        );
        for (const p of peer ? [me, peer] : [me]) {
          check((p.battles ?? 0) < rules.limit, "対戦回数の上限です");
          check(
            p.balance[axis] >= stake * rules.divisor,
            "掛け金は選んだ残高の20％以内です",
          );
        }
        const source = accept ? peer! : me;
        const quiz = quizFor(
          id,
          source.id,
          source.battles ?? 0,
          !!c.battle.expanded,
        );
        check(
          b.quizId === quiz.id,
          "問題が変わりました。もう一度確認してください",
        );
        const own = grade(quiz, b.answers);
        if (kind === "battleInvite") {
          check(
            peer && (!peer.challenge || peer.challenge.until <= at),
            "相手は招待中です",
          );
          const challenge: Challenge = {
            id: randomUUID(),
            sender: pid,
            receiver: peer.id,
            stake,
            axis,
            until: Math.min(at + rules.ttl, room.end),
            quiz: publicQuiz(quiz),
          };
          me.challenge = peer.challenge = challenge;
          tx.create(matches.doc(challenge.id), { answers: b.answers });
          text = peer.name + "さんへ招待を送りました";
          otherText = me.name + "さんからコードバトルの招待";
          break;
        }
        const opponent = accept ? grade(quiz, submission) : null;
        const cpu = rolls
          .slice(0, quiz.questions.length)
          .filter((r) => r < rules.cpu).length;
        function settle(p: Player, result: ReturnType<typeof resolveBattle>) {
          p.lastBattle = result;
          p.challenge = null;
          p.battles = (p.battles ?? 0) + 1;
          p.balance = add(p.balance, result.delta);
          return (
            "コードバトル 対" +
            result.name +
            "　" +
            result.score +
            "対" +
            result.opponent +
            "　" +
            (result.score === result.opponent
              ? "引き分け"
              : (result.score > result.opponent ? "勝ち ＋" : "負け ") +
                format(result.delta))
          );
        }
        text = settle(
          me,
          resolveBattle(
            b.opId,
            own,
            opponent?.score ?? cpu,
            peer?.name ?? "CPU",
            axis,
            stake,
          ),
        );
        if (accept && opponent && peer && match) {
          otherText = settle(
            peer,
            resolveBattle(b.opId, opponent, own.score, me.name, axis, stake),
          );
          tx.delete(matches.doc(match.id));
        }
        gamble = true;
        break;
      }
      case "shop": {
        const skill = b.skillId as Skill;
        check(me.shop.includes(skill), "マイショップ対象外です");
        const s = c.skills[skill],
          count = me.bought[skill] ?? 0;
        check(s.shop && count < s.limit, "購入上限です");
        me.balance = pay(before, s.shop);
        me.bought[skill] = count + 1;
        text = "購入　" + give(me, skill);
        break;
      }
      case "draw": {
        check(
          b.axis === "re" || b.axis === "im",
          "支払方法を選択してください",
          400,
        );
        check(me.draws < c.draw.limit, "ガチャ上限です");
        me.balance = pay(
          before,
          b.axis === "re" ? cents(c.draw.cost) : cents(0, c.draw.cost),
        );
        me.draws++;
        acquired = draw(rolls[0], rolls[1], c);
        text = "ガチャ　" + give(me, acquired);
        break;
      }
      case "use": {
        const card = getCard(me, b.itemId);
        check(!card.code, "取引待ちのカードです");
        me.balance = apply(before, card.skill, c, b.angle, rolls[0]);
        usedSkill = card.skill;
        if (card.skill === "schrodinger") gamble = true;
        remove(me, card);
        text =
          "使用　" + c.skills[card.skill].name + " → " + format(me.balance);
        break;
      }
      case "claim": {
        const m = market(before, room.start, room.end, at, c);
        check(m && m.index === b.index, "市場が切り替わりました");
        check(!me.claims.includes(m.index), "受け取り済みです");
        me.balance = m.after;
        me.claims.push(m.index);
        marketHit = m.tier !== "base";
        tx.create(ref.collection("marketClaims").doc(pid + "_" + m.index), {
          at,
          amount: m.amount,
          tier: m.tier,
          fever: m.fever,
        });
        const label =
          m.tier === "just"
            ? "ジャスト"
            : m.tier === "hit"
              ? "角度一致"
              : "通常";
        text =
          "市場ボーナス（" +
          label +
          (m.fever ? "・フィーバー2倍" : "") +
          "）　スコア＋" +
          m.amount / 100 +
          "　残高 " +
          format(m.after);
        break;
      }
      case "emergency": {
        check(
          me.rescues < c.emergency &&
            before.re <= 0 &&
            before.im <= 0 &&
            (before.re || before.im),
          "緊急回転の条件外です",
        );
        me.rescues++;
        me.balance = scale(before, -1);
        text = "緊急回転";
        break;
      }
      case "bankruptcy": {
        check(
          me.rev === b.expectedRevision,
          "残高やカードが変わりました。もう一度確認してください",
        );
        check(
          !room.deadlines?.wheel ||
            !room.wheel?.bets.some((b) => b.name === me.name),
          "ルーレットの精算後に自己破産できます",
        );
        check(me.resets < c.bankruptcy.limit, "自己破産の上限です");
        unlist(me.cards.flatMap((x) => (x.code ? [x.code] : [])));
        for (const card of me.cards)
          if (card.code) change(card.code, { state: "CANCELLED" });
        if (me.matchCode) {
          change(me.matchCode.code, { state: "CANCELLED" });
          delete me.matchCode;
        }
        me.resets++;
        if (c.bankruptcy.resetActions) {
          me.bought = {};
          me.trades =
            me.draws =
            me.fusions =
            me.spins =
            me.battles =
            me.rescues =
              0;
          delete me.lastSpin;
          delete me.lastBattle;
        }
        me.cards = [];
        me.balance = c.bankruptcy.balance;
        text =
          "自己破産　" +
          Array.from({ length: c.bankruptcy.cards }, (_, i) =>
            give(me, draw(rolls[2 * i], rolls[2 * i + 1], c)),
          ).join(" / ");
        break;
      }
      case "publishCard":
      case "list":
      case "invite": {
        code = generated;
        let card: Card | undefined;
        if (kind === "list" || kind === "publishCard") {
          check(me.trades < c.trades, "取引上限です");
          card = getCard(me, b.itemId);
          check(!card.code, "QR発行済みです");
          card.code = code;
          text = "取引QR発行　" + c.skills[card.skill].name;
          if (kind === "publishCard") {
            check(c.arcade, "新しい試合でご利用ください");
            tx.update(ref, {
              listings: [
                ...(room.listings ?? []),
                { name: me.name, skill: card.skill, code },
              ],
            });
            text = "マーケットに出品　" + c.skills[card.skill].name;
          }
        } else {
          check(!me.invite, "友達QR発行済みです");
          me.invite = code;
          text = "友達QR発行";
        }
        tx.create(offers.doc(code), {
          sellerId: pid,
          name: me.name,
          publicSale: kind === "publishCard",
          skill: card?.skill ?? null,
          item: card?.id ?? "",
          state: "OPEN",
        });
        break;
      }
      case "cancel":
      case "reject": {
        check(offer && b.code, "コードが無効です");
        if (offer.mode) {
          if (offer.mode === "gift") delete me.giftCode;
          else delete me.matchCode;
        } else if (offer.skill) {
          check(kind === "cancel", "取引QRです");
          unlist([b.code]);
          delete getCard(me, offer.item).code;
        } else {
          check(me.invite === b.code, "無効な招待です");
          me.invite = "";
          me.request = "";
          me.requestName = "";
          if (peer) {
            peer.applied = "";
            otherText = "友達申請が終了しました";
          }
        }
        change(b.code, { state: "CANCELLED" });
        text = "QRを取り消しました";
        break;
      }
      case "request":
      case "withdraw": {
        check(
          peer && offer && !offer.skill && b.code && peer.invite === b.code,
          "友達QRではありません",
        );
        check(!me.friends[peer.id], "すでに友達です");
        if (kind === "withdraw") {
          check(offer.applicant === pid, "申請がありません");
          me.applied = "";
          peer.invite = "";
          peer.request = "";
          peer.requestName = "";
          change(b.code, { state: "CANCELLED" });
          text = otherText = "友達申請の取消";
        } else {
          check(
            !offer.applicant && !me.applied && me.request !== peer.id,
            "申請中です",
          );
          me.applied = b.code;
          peer.request = pid;
          peer.requestName = me.name;
          change(b.code, { applicant: pid });
          text = peer.name + "さんに申請しました";
          otherText = me.name + "さんから友達申請";
        }
        break;
      }
      case "approve":
      case "buy": {
        check(peer && offer && b.code, "相手を確認できません");
        const friends = kind === "approve";
        if (friends) {
          check(
            !offer.skill &&
              me.request === peer.id &&
              peer.applied === b.code &&
              !me.friends[peer.id],
            "申請が無効です",
          );
          me.invite = "";
          me.request = "";
          me.requestName = "";
          peer.applied = "";
        } else {
          check(offer.skill, "取引QRではありません");
          const card = getCard(peer, offer.item);
          check(
            card.code === b.code && offer.skill === card.skill,
            "無効なカードです",
          );
          check(me.trades < c.trades && peer.trades < c.trades, "取引上限です");
          const s = c.skills[card.skill];
          me.balance = pay(before, s.trade);
          if (offer.publicSale) unlist([b.code]);
          const payout = offer.publicSale
            ? scale(s.trade, 1 - c.arcade.fee)
            : s.trade;
          if (c.arcade && !offer.publicSale)
            me.balance = add(me.balance, scale(s.trade, c.arcade.cashback));
          peer.balance = add(peer.balance, payout);
          me.trades++;
          peer.trades++;
          remove(peer, card);
          me.cards.push({ id: card.id, skill: card.skill });
        }
        change(b.code, { state: "SOLD" });
        const report = (p: Player, q: Player, buyer: boolean) => {
          if (c.arcade && offer?.skill) {
            const s = c.skills[offer.skill],
              price = s.trade;
            return buyer
              ? q.name +
                  "さんから " +
                  s.name +
                  " を受け取りました　支払 " +
                  format(price) +
                  (offer.publicSale
                    ? "（マーケット）"
                    : " ・ 還元 " + format(scale(price, c.arcade.cashback)))
              : q.name +
                  "さんに " +
                  s.name +
                  " を販売しました　入金 " +
                  format(
                    offer.publicSale ? scale(price, 1 - c.arcade.fee) : price,
                  ) +
                  (offer.publicSale
                    ? "（手数料 " + format(scale(price, c.arcade.fee)) + "）"
                    : "");
          }
          const record = p.friends[q.id];
          const prefix =
            q.name +
            (friends
              ? "さんと友達になりました"
              : "さん" +
                (buyer ? "から購入　" : "に販売　") +
                c.skills[offer!.skill!].name);
          const summary =
            prefix +
            (!friends
              ? "　" +
                (buyer ? "支払 " : "入金 ") +
                format(c.skills[offer!.skill!].trade) +
                " ・ 交流 " +
                new Set([...p.history.map((e) => e.peer).filter(Boolean), q.id])
                  .size +
                "人"
              : "");
          if (!friends && (!record || record.traded)) return summary;
          const count = Object.values(p.friends).filter(
            (f) => friends || f.traded,
          ).length;
          const bonus = reward(
            friends ? "registration" : "trade",
            count,
            true,
            c,
          );
          p.friends[q.id] = {
            ...record,
            name: q.name,
            traded: !friends,
            ...(c.social ? { wishes: q.wishes ?? [] } : {}),
          };
          return summary + (bonus ? "　特典 " + give(p, bonus) : "　特典上限");
        };
        text = report(me, peer, true);
        otherText = report(peer, me, false);
        break;
      }
      default:
        throw new Failure("操作が不正です", 400);
    }
    const save = (
      p: Player,
      previous: Player["balance"],
      message: string,
      other?: Player,
    ) => {
      // Ensure a pending win can always be credited after later card effects.
      const v = p.live;
      const gain = (v?.stake ?? 0) * (c.battle?.duelGain ?? 1);
      const upper = v
        ? add(p.balance, v.axis === "re" ? cents(gain) : cents(0, gain))
        : p.balance;
      if (room.deadlines?.wheel) {
        const pending = room.wheel?.bets.find((bet) => bet.name === p.name);
        if (pending)
          pending.stakes.forEach((stake, i) => {
            const amount = payout(c.arcade, stake, i);
            add(upper, amount);
            if (v) add(p.balance, amount);
          });
      }
      p.rev++;
      const entry = {
        at,
        text: message,
        ...(usedSkill && p.id === pid ? { usedSkill } : {}),
        ...(kind === "bankruptcy"
          ? { notice: "自己破産しました" }
          : kind === "draw" && acquired && c.skills[acquired].rarity === "SSR"
            ? { notice: "SSRを当てました" }
            : {}),
        before: previous,
        after: p.balance,
        ...(kind === "buy" && other ? { peer: other.id } : {}),
        ...(marketHit && p.id === pid ? { marketHit: true } : {}),
        ...(gamble ? { gamble: true } : {}),
      };
      p.history.unshift(entry);
      tx.set(people.doc(p.id), p);
      return entry;
    };
    const changes = [save(me, before, text, peer)];
    for (const p of spectators) {
      const previous = p.balance;
      const bonus = eventBonus(previous, c.encounter, false, true);
      p.balance = add(previous, bonus);
      changes.push(
        save(
          p,
          previous,
          "ペアチャレンジ全体目標達成 ＋" +
            (c.encounter.points
              ? c.encounter.group / 100 + "pt（変化 " + format(bonus) + "）"
              : format(bonus)),
        ),
      );
    }
    if (peer && otherBefore && otherText)
      changes.push(save(peer, otherBefore, otherText, me));
    tx.create(ref.collection("transactions").doc(), {
      at,
      kind,
      opId: b.opId,
      actorIds: peer ? [pid, peer.id, ...spectators.map((p) => p.id)] : [pid],
      changes,
    });
    return { text, code, revision: me.rev, acquired };
  });
}
