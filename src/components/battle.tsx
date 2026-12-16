"use client";
import { useState } from "react";
import { Button } from "./ui/button";
import type { View, Quiz, DuelResult } from "@/lib/game/model";
import { format, cents } from "@/lib/complex";
import { Icon } from "./art";

const training = [
  {
    lang: "JavaScript",
    code: "let points = 5;\npoints += 3;\nconsole.log(points)",
    choices: ["3", "8", "53"],
    answer: 1,
    why: "数値の5に3を足すと8です。",
  },
  {
    lang: "Python",
    code: 'colors = ["赤", "青"]\nprint(len(colors))',
    choices: ["1", "2", "3"],
    answer: 1,
    why: "リストの要素数は2個です。",
  },
  {
    lang: "C",
    code: 'int x = 7;\nprintf("%d", x / 2);',
    choices: ["3", "3.5", "4"],
    answer: 0,
    why: "C の整数除算は小数点以下を切り捨てて 3 になります。",
  },
];
type Send = (kind: string, params?: object) => Promise<void>;
const price = (axis: string, value: number) =>
  format(axis === "re" ? cents(value) : cents(0, value));
function bringReportIntoView(node: HTMLElement | null) {
  if (
    node &&
    (node.getBoundingClientRect().top > window.innerHeight - 180 ||
      node.getBoundingClientRect().top < 70)
  )
    node.scrollIntoView({ block: "start" });
}
function Report({ r }: { r: DuelResult }) {
  const win = r.score > r.opponent,
    tie = r.score === r.opponent;
  return (
    <section className="box" role="status" ref={bringReportIntoView}>
      <h2>
        {r.id === "local"
          ? "練習結果"
          : tie
            ? "引き分け"
            : win
              ? "勝利！"
              : "今回は負け"}
        　
        {r.id !== "local" && (
          <span>
            {win ? "＋" : ""}
            {format(r.delta)}
          </span>
        )}
      </h2>
      <b>あなた {r.score} / 3 問正解</b>
      {r.id !== "local" && (
        <p>
          {r.name}　{r.opponent} / 3 問正解
        </p>
      )}
      {r.review.map((x, i) => (
        <details key={i}>
          <summary>
            問{i + 1}
            {x.lang ? " (" + x.lang + ")" : ""}　
            {x.answer === x.selected ? "正解" : "不正解"} ・ 正答 {x.answer}
          </summary>
          <pre>{x.code}</pre>あなたの回答 {x.selected} <p>{x.why}</p>
        </details>
      ))}
    </section>
  );
}
function Questions({
  quiz,
  label,
  finish,
}: {
  quiz: Quiz;
  label: string;
  finish: (answers: number[]) => void;
}) {
  const [answers, set] = useState([-1, -1, -1]);
  return (
    <section className="box">
      <h2>出力を予想しよう</h2>
      <p>表示されたコードの出力結果を予想して選んでください。</p>
      {quiz.questions.map((q, i) => (
        <fieldset key={i} className="min-w-0">
          <legend>
            問 {i + 1} / 3 {q.lang && <span>({q.lang})</span>}
          </legend>
          <pre>{q.code}</pre>
          <div className="grid grid-cols-3 gap-2">
            {q.choices.map((choice, j) => (
              <Button
                key={j}
                variant={answers[i] === j ? "default" : "outline"}
                aria-pressed={answers[i] === j}
                onClick={() => set(answers.map((v, k) => (k === i ? j : v)))}
              >
                {choice}
              </Button>
            ))}
          </div>
        </fieldset>
      ))}
      <Button
        className="w-full"
        disabled={answers.includes(-1)}
        onClick={() => finish(answers)}
      >
        {label}
      </Button>
    </section>
  );
}
export default function Battle({
  view,
  now,
  send,
}: {
  view: View;
  now: number;
  send: Send;
}) {
  const p = view.me!,
    rules = view.room.config.battle;
  const [axis, change] = useState<"re" | "im">("re"),
    [amount, choose] = useState(rules.stakes[1]),
    [to, target] = useState(""),
    [mode, set] = useState<"setup" | "play" | "practice">("setup");
  const [sample, grade] = useState<DuelResult>();
  const offer = p.challenge && p.challenge.until > now ? p.challenge : null;
  const incoming = offer && offer.receiver === p.id;
  const left = rules.limit - (p.battles ?? 0);
  const available = (stake: number, a: "re" | "im") =>
    stake * rules.divisor <= p.balance[a];
  const report = p.lastBattle;
  if (mode === "practice")
    return (
      <>
        <div className="box">
          <b>無料練習 ・ 残高と回数は変わりません</b>
          <Button
            variant="outline"
            className="block"
            onClick={() => {
              set("setup");
              grade(undefined);
            }}
          >
            勝負に戻る
          </Button>
        </div>
        {sample ? (
          <>
            <Report r={sample} />
            <Button onClick={() => grade(undefined)}>もう一度練習</Button>
          </>
        ) : (
          <Questions
            quiz={{ id: "local", questions: training }}
            label="答えを見る"
            finish={(answers) => {
              const review = training.map((q, i) => ({
                lang: q.lang,
                code: q.code,
                selected: q.choices[answers[i]],
                answer: q.choices[q.answer],
                why: q.why,
              }));
              grade({
                id: "local",
                name: "練習",
                review,
                score: review.filter((q) => q.answer === q.selected).length,
                opponent: 0,
                delta: cents(0),
              });
            }}
          />
        )}
      </>
    );
  if (offer) {
    const other = incoming ? offer.sender : offer.receiver;
    return (
      <>
        <section className="box">
          <h2>
            {p.friends[other]?.name}さん{incoming ? "からの招待" : "の回答待ち"}
          </h2>
          <p>
            掛け金 {price(offer.axis, offer.stake)}　残り{" "}
            {Math.ceil((offer.until - now) / 1000)}秒
          </p>
          <p>全3問の正解数で勝負。同点・取消・時間切れは増減なし。</p>
          <Button
            variant="outline"
            onClick={() => send("battleCancel", { challengeId: offer.id })}
          >
            {incoming ? "辞退する" : "招待を取り消す"}
          </Button>
        </section>
        {incoming &&
          (available(offer.stake, offer.axis) ? (
            <Questions
              key={offer.id}
              quiz={offer.quiz}
              label={price(offer.axis, offer.stake) + "を賭けて回答を確定"}
              finish={(answers) =>
                send("battleAccept", {
                  answers,
                  quizId: offer.quiz.id,
                  challengeId: offer.id,
                })
              }
            />
          ) : (
            <p className="box">掛け金が残高の20％を超えています。</p>
          ))}
      </>
    );
  }
  const fee = price(axis, amount),
    opponent = p.friends[to]?.name ?? "CPU";
  if (mode === "play" && view.quiz)
    return (
      <>
        <div className="box">
          <h2>
            対 {opponent}　{fee}
          </h2>
          <p>
            勝ち ＋{fee} ／ 負け −{fee} ／ 同点 0円
          </p>
          <Button variant="outline" onClick={() => set("setup")}>
            条件を変更
          </Button>
        </div>
        <Questions
          key={view.quiz.id}
          quiz={view.quiz}
          label={to ? fee + "で友達を招待" : fee + "を賭けて回答を確定"}
          finish={(answers) => {
            set("setup");
            void send(to ? "battleInvite" : "battleSolo", {
              axis,
              stake: amount,
              answers,
              quizId: view.quiz!.id,
              ...(to ? { opponent: to } : {}),
            });
          }}
        />
      </>
    );
  return (
    <>
      {report && <Report r={report} />}
      <section className="box">
        <h2 className="flex items-center gap-2">
          <Icon name="コードバトル" />
          コードバトル
        </h2>
        <p>
          コードを読んで出力を当てる3問勝負。正解が多い方が勝ち。同点なら増減なし。
        </p>
        <Button variant="outline" onClick={() => set("practice")}>
          無料で練習する
        </Button>
        <label className="block font-bold">
          対戦相手
          <select
            className="w-full mt-2"
            value={to}
            onChange={(e) => target(e.target.value)}
          >
            <option value="">CPU（ひとりで遊ぶ）</option>
            {Object.entries(p.friends).map(([id, f]) => (
              <option key={id} value={id}>
                {f.name} さん
              </option>
            ))}
          </select>
        </label>
        <p>
          {to
            ? "回答してから招待します。相手が90秒以内に回答すると決着します。"
            : "CPUは各問で約67％の確率で正解します。友達登録すると対人戦もできます。"}
        </p>
        <h3>使う残高</h3>
        <div className="grid grid-cols-2 gap-2">
          {(["re", "im"] as const).map((a) => (
            <Button
              key={a}
              aria-pressed={a === axis}
              variant={axis === a ? "default" : "outline"}
              onClick={() => change(a)}
            >
              {a === "re" ? "実部" : "虚部"}　{price(a, p.balance[a])}
            </Button>
          ))}
        </div>
        <h3>掛け金 ・ 選んだ残高の20％まで</h3>
        <div className="grid grid-cols-2 gap-2">
          {rules.stakes.map((stake) => (
            <Button
              key={stake}
              aria-pressed={stake === amount}
              disabled={!available(stake, axis)}
              variant={amount === stake ? "default" : "outline"}
              onClick={() => choose(stake)}
            >
              {price(axis, stake)}
            </Button>
          ))}
        </div>
        <p>
          残り {left} 戦　
          {available(amount, axis)
            ? "最大損失 " + fee
            : "残高に合う金額を選ぶか無料練習をお試しください。"}
        </p>
        <Button
          className="w-full"
          disabled={!left || !available(amount, axis)}
          onClick={() => set("play")}
        >
          問題を見る
        </Button>
      </section>
    </>
  );
}
