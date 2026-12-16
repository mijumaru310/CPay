"use client";
import { useEffect, useRef } from "react";
import type { Skill } from "@/config/skills";
import type { Config } from "@/config/game";
import { Art } from "./art";
import { Button } from "./ui/button";

export function Sparks() {
  return (
    <div aria-hidden="true" className="sparks">
      {Array.from({ length: 36 }, (_, i) => (
        <i
          key={i}
          style={{
            left: ((i * 37) % 100) + "%",
            animationDelay: (i % 8) * 0.09 + "s",
            animationDuration: 1.4 + (i % 7) * 0.18 + "s",
            background: ["#ffdd88", "#ff7390", "#70f3e5", "#b4b6ff"][i % 4],
          }}
        />
      ))}
    </div>
  );
}
export function Splash() {
  return (
    <div className="splash" aria-hidden="true">
      <div className="app-mark">ℂ</div>
      <b>ℂ Pay</b>
      <p>お金に、虚数という選択肢を。</p>
    </div>
  );
}
export function Reveal({
  skill,
  config,
  close,
  again,
}: {
  again?: { left: number; cost: string; reason: string; draw: () => void };
  skill: Skill;
  config: Config;
  close: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = dialog.current!;
    el.showModal();
    return () => el.close();
  }, []);
  const s = config.skills[skill];
  return (
    <dialog
      aria-label="獲得カード"
      ref={dialog}
      onCancel={close}
      className={"reveal " + s.rarity}
    >
      <Sparks />
      <section>
        <div className="radiance" />
        <div className="pack">
          <span>ℂ</span>
          <b>COMPLEX PAY</b>
        </div>
        <div className="revealed">
          <b className="tier">{s.rarity}</b>
          <Art skill={skill} size={184} />
          <p>カード獲得</p>
          <h2>{s.name}</h2>
          <p>{s.effect}</p>
        </div>
      </section>
      {again && (
        <p className="text-center mb-3">
          残り{again.left}回　{again.reason || "1回 " + again.cost}
        </p>
      )}
      <div className="flex justify-center gap-3">
        <Button variant="outline" className="text-slate-900" onClick={close}>
          閉じる
        </Button>
        {again && (
          <Button disabled={!!again.reason} onClick={again.draw}>
            もう一回引く
          </Button>
        )}
      </div>
    </dialog>
  );
}
