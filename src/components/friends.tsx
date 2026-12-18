"use client";
import { useState } from "react";
import { Button } from "./ui/button";

import { Art } from "./art";
import { format } from "@/lib/complex";
import type { View } from "@/lib/game/model";
import type { Skill } from "@/config/skills";

export default function Friends({
  view,
  now,
  send,
  sell,
  duel,
}: {
  view: View;
  now: number;
  send: (kind: string, body: object) => Promise<void>;
  sell: (id: string) => void;
  duel: (id: string) => void;
}) {
  const p = view.me!,
    c = view.room.config,
    r = c.social;
  const [pick, choose] = useState<Skill>("real_bonus");
  const mine = p.wishes ?? [];
  const active = p.signal && p.signal.until > now ? p.signal : null;
  const count = Object.values(p.friends).filter((f) => f.paired).length;
  const incoming = active?.to === p.id;
  const peer = active && p.friends[incoming ? active.from : active.to];
  const data = active && {
    opponent: incoming ? active.from : active.to,
    challengeId: active.id,
  };
  return (
    <>
      <section className="box">
        <h2>
          ペアで協力　{count} / {r.limit}組
        </h2>
        <p>
          1人が合図を送って、もう1人が{r.ttl / 1000}秒以内に応えれば成功！
          同じ相手とは1回まで。
        </p>
        <div className="market-preview">
          2人に同じ金額（{r.bonuses.map((n) => n / 100 + "i円").join("・")}
          から等確率）と、それぞれランダムなカード1枚。虚部が負ならスコアが下がる場合があります。
        </div>
        {active && peer && data && (
          <div className="pair-call">
            <b>
              {peer.name}さん{incoming ? "からの合図" : "の返事を待っています"}
              　残り{Math.ceil((active.until - now) / 1000)}秒
            </b>
            {incoming && (
              <Button onClick={() => send("sync", data)}>合図に応える</Button>
            )}
            <Button variant="outline" onClick={() => send("stopSignal", data)}>
              {incoming ? "見送る" : "合図を取り消す"}
            </Button>
          </div>
        )}
        {!Object.keys(p.friends).length && (
          <p>まずは友達QRで登録しましょう。</p>
        )}
        {Object.entries(p.friends).map(([id, f]) => (
          <article key={id} className="friend-profile">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <div>
                <b>{f.name}</b>
                <small className="block">
                  {f.traded ? "初取引済み" : "初取引前"}
                </small>
              </div>
              {f.paired ? (
                <strong className="text-teal-700">✓ 協力成功</strong>
              ) : (
                count < r.limit &&
                !active && (
                  <Button onClick={() => send("signal", { opponent: id })}>
                    合図を送る
                  </Button>
                )
              )}
            </div>
            {c.battle && (!p.challenge || p.challenge.until <= now) && (
              <Button
                variant="outline"
                className="my-2 w-full h-auto whitespace-normal break-all"
                onClick={() => duel(id)}
              >
                {f.name}さんとコードバトル
              </Button>
            )}
            <small>ほしい物</small>
            {!f.wishes?.length && <span>　未登録</span>}
            {f.wishes?.map((skill) => {
              const card = p.cards.find((x) => x.skill === skill && !x.code);
              return (
                <div className="wish" key={skill}>
                  <Art skill={skill} size={42} />
                  <span>
                    {c.skills[skill].name}
                    <small className="block">
                      {format(c.skills[skill].trade)}
                    </small>
                  </span>
                  {card ? (
                    <Button variant="outline" onClick={() => sell(card.id)}>
                      売る
                    </Button>
                  ) : (
                    <small>手持ちなし</small>
                  )}
                </div>
              );
            })}
          </article>
        ))}
      </section>
      <section className="box">
        <h2>
          自分のほしい物　{mine.length} / {r.wishes}
        </h2>
        <p>
          登録した友達だけに見えます。カードを受け取ったらリストから外しましょう。
        </p>
        {mine.map((skill) => (
          <div key={skill} className="wish">
            <Art skill={skill} size={42} />
            <span>{c.skills[skill].name}</span>
            <Button
              variant="outline"
              onClick={() => send("wish", { skillId: skill })}
            >
              外す
            </Button>
          </div>
        ))}
        {mine.length < r.wishes && (
          <div className="flex gap-2">
            <select
              className="min-w-0 flex-1"
              aria-label="ほしいカード"
              value={pick}
              onChange={(e) => choose(e.target.value as Skill)}
            >
              {Object.entries(c.skills).map(([id, s]) => (
                <option value={id} key={id}>
                  {s.rarity}　{s.name}
                </option>
              ))}
            </select>
            <Button
              disabled={mine.includes(pick)}
              onClick={() => send("wish", { skillId: pick })}
            >
              {mine.includes(pick) ? "登録済" : "追加"}
            </Button>
          </div>
        )}
      </section>
    </>
  );
}
