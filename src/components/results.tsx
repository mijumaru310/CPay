import type { Result } from "@/lib/game/model";
import { jst } from "@/lib/client";
import { cents, format, magnitude, squared } from "@/lib/complex";
import { Sparks } from "./reveal";
export default function Results({ result: r }: { result: Result }) {
  const top = Math.max(0, ...r.rows.map((x) => x.contacts));
  const champions = r.rows.filter((x) => x.rank === 1);

  const maxMarketHits = Math.max(0, ...r.rows.map((x) => x.marketHits ?? 0));
  const maxImAbs = Math.max(0, ...r.rows.map((x) => Math.abs(x.balance.im)));
  const q3 = r.rows.filter((x) => x.balance.re < 0 && x.balance.im < 0);
  const maxQ3 = q3.reduce(
    (best, x) => (squared(x.balance) > best ? squared(x.balance) : best),
    0n,
  );
  const maxGamble = Math.max(0, ...r.rows.map((x) => x.gambleCount ?? 0));

  const awards = [
    top > 0
      ? {
          title: "交流王",
          winners: r.rows
            .filter((x) => x.contacts === top)
            .map((x) => x.name)
            .join("・"),
          detail: top + "人",
        }
      : null,
    maxMarketHits > 0
      ? {
          title: "精密航法賞",
          winners: r.rows
            .filter((x) => (x.marketHits ?? 0) === maxMarketHits)
            .map((x) => x.name)
            .join("・"),
          detail: "市場一致 " + maxMarketHits + "回",
        }
      : null,
    maxImAbs > 0
      ? {
          title: "虚数王",
          winners: r.rows
            .filter((x) => Math.abs(x.balance.im) === maxImAbs)
            .map((x) => x.name)
            .join("・"),
          detail: "虚部絶対値 " + format(cents(maxImAbs)).slice(0, -1) + "i",
        }
      : null,
    maxQ3 > 0n
      ? {
          title: "マイナス王",
          winners: q3
            .filter((x) => squared(x.balance) === maxQ3)
            .map((x) => x.name)
            .join("・"),
          detail:
            "第3象限 " +
            magnitude(
              q3.find((x) => squared(x.balance) === maxQ3)!.balance,
            ).toFixed(2) +
            " pt",
        }
      : null,
    maxGamble > 0
      ? {
          title: "ギャンブラー賞",
          winners: r.rows
            .filter((x) => (x.gambleCount ?? 0) === maxGamble)
            .map((x) => x.name)
            .join("・"),
          detail: "挑戦 " + maxGamble + "回",
        }
      : null,
  ].filter((x): x is NonNullable<typeof x> => x !== null);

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
