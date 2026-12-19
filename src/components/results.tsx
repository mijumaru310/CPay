import {
  awardOrder,
  currentAward,
  type View,
  type Result,
} from "@/lib/game/model";
import { jst } from "@/lib/client";
import { format, magnitude } from "@/lib/complex";
import { Sparks } from "./reveal";
export default function Results({ result: r }: { result: Result }) {
  const champions = r.rows.filter((x) => x.rank === 1);
  const awards = awardOrder(r)
    .slice(0, -1)
    .map((_, i) => currentAward(r, i + 1));
  return (
    <section className="standings">
      {champions.length > 0 && (
        <div className="champions">
          <Sparks />
          <Cup />
          <h2>優勝　{champions.map((x) => x.name).join("・")}</h2>
          <b>
            {magnitude(champions[0].balance).toFixed(2)} <span>pt</span>
          </b>
        </div>
      )}
      {awards.map((a) => (
        <p className="award" key={a.title}>
          {a.title}　{a.winners}（{a.detail}）
        </p>
      ))}
      <h3>総合ランキング</h3>
      <ol>
        {r.rows.map((p) => (
          <li className="place" key={p.name}>
            <b data-place={p.rank}>{p.rank}位</b>
            <strong>{p.name}</strong>
            <div>
              {magnitude(p.balance).toFixed(2)} pt
              <small className="block">{format(p.balance)}</small>
            </div>
          </li>
        ))}
      </ol>
      <small>
        {jst(r.from)} 〜 {jst(r.to)} JST ・ 取引 {r.sales}件
      </small>
    </section>
  );
}

function Cup() {
  return (
    <svg viewBox="0 0 100 92" width="88" aria-hidden="true">
      <path
        d="M23 17H7Q7 53 37 52M77 17H93Q93 53 63 52"
        stroke="#ffe4a5"
        strokeWidth="6"
        fill="none"
      />
      <path
        fill="#ffca50"
        d="M20 8H80L75 34Q72 56 55 60V72H69L76 82H24L31 72H45V60Q28 56 25 34Z"
      />
      <path fill="#fff3c1" d="M20 8H50V59Q28 56 25 34Z" />
      <path
        fill="#a76212"
        d="M50 15L55 26 67 27 58 36 60 48 50 42 40 48 42 36 33 27 45 26Z"
      />
    </svg>
  );
}
function resetPosition(node: HTMLElement | null) {
  if (node && node.getBoundingClientRect().top < 0) window.scrollTo(0, 0);
}
export function Ceremony({ award }: { award: NonNullable<View["award"]> }) {
  return (
    <section
      key={award.stage}
      className="champions ceremony"
      data-award={award.key}
      role="status"
      aria-atomic="true"
      ref={resetPosition}
    >
      <Sparks />
      <small>
        ℂ Pay　／　結果発表　{award.stage} / {award.total}
      </small>
      {award.key === "champion" ? (
        <Cup />
      ) : (
        <svg
          width="96"
          viewBox="0 0 100 100"
          fill="none"
          stroke="currentColor"
          strokeWidth="5"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <circle cx="50" cy="50" r="46" opacity=".45" />
          {award.key === "skillCount" ? (
            <>
              <path d="M27 32 50 21 73 32 50 43Z M27 46 50 57 73 46 M27 60 50 71 73 60" />
            </>
          ) : award.key === "leap" ? (
            <path d="M22 66 41 46 54 57 76 32 M55 32H76V53" />
          ) : (
            <>
              <ellipse
                cx="50"
                cy="50"
                rx="40"
                ry="16"
                transform="rotate(-40 50 50)"
              />
              <circle cx="50" cy="50" r="8" fill="currentColor" />
              <circle cx="73" cy="29" r="5" fill="currentColor" />
            </>
          )}
        </svg>
      )}
      <h2>{award.title}</h2>
      <strong>{award.winners}</strong>
      <b>{award.detail}</b>
    </section>
  );
}
