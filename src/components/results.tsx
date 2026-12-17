import type { Result } from "@/lib/game/model";
import { jst } from "@/lib/client";
import { format, magnitude } from "@/lib/complex";
import { Sparks } from "./reveal";
export default function Results({ result: r }: { result: Result }) {
  const champions = r.rows.filter((x) => x.rank === 1);
  const awards = (["distance", "leap"] as const).map((key, i) => {
    const best = Math.max(0, ...r.rows.map((x) => x[key] ?? 0));
    return {
      title: i ? "一度に一番増やしたで賞" : "たくさん移動したで賞",
      winners: best
        ? r.rows
            .filter((x) => x[key] === best)
            .map((x) => x.name)
            .join("・")
        : "該当なし",
      detail:
        (i ? "最大アップ +" : "総移動 ") + best.toFixed(2) + (i ? "点" : ""),
    };
  });
  return (
    <section className="standings">
      {champions.length > 0 && (
        <div className="champions">
          <Sparks />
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
