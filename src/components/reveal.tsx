"use client";
import { useLayoutEffect, useRef } from "react";
import type { Skill } from "@/config/skills";
import type { Config } from "@/config/game";
import { Foil } from "./foil";
import { fanfare } from "@/lib/sound";
import type { CSSProperties } from "react";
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
export function Splash({ start = false }: { start?: boolean }) {
  return (
    <div className={start ? "splash game-start" : "splash"} aria-hidden="true">
      <div className="app-mark">ℂ</div>
      <b>ℂ Pay</b>
      <p>{start ? "ゲームスタート" : "お金に、虚数という選択肢を。"}</p>
    </div>
  );
}

const timing = { N: 0.5, R: 0.93, SSR: 1.48 };
function Orbit({ level }: { level: number }) {
  return (
    <div className="orbit" aria-hidden="true">
      <div className="sky" />
      <div className="wheel">
        <svg viewBox="-150 -150 300 300" fill="none" stroke="currentColor">
          <circle r="139" strokeWidth=".5" />
          <circle r="133" strokeWidth="5" strokeDasharray="1 6.74" />
          <circle r="108" strokeWidth=".7" strokeDasharray="42 8 5 8" />
          {Array.from({ length: 12 }, (_, i) => (
            <g key={i} transform={"rotate(" + i * 30 + ")"}>
              <path d="M0-112v-15" />
              <path d="M0-148l3 9-3 9-3-9z" fill="currentColor" stroke="none" />
            </g>
          ))}
        </svg>
      </div>
      <div className="halo" />
      <div className="halo second" />
      <div className="burst" />
      {Array.from({ length: 12 + level * 8 }, (_, i) => (
        <i
          key={i}
          style={
            {
              "--phase": i * 137.508 + "deg",
              "--distance": 42 + ((i * 19) % 37) + "%",
              "--drift": ((i * 7) % 13) * 0.041 + "s",
            } as CSSProperties
          }
        >
          <b />
        </i>
      ))}
    </div>
  );
}

export function Reveal({
  pullId,
  skill,
  config,
  close,
  again,
  silent = false,
}: {
  pullId?: string;
  again?: {
    left: number;
    cost: string;
    balance?: string;
    reason: string;
    draw: () => void;
  };
  skill: Skill;
  config: Config;
  close: () => void;
  silent?: boolean;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const cancel = useRef<(() => void) | undefined>(undefined);
  const s = config.skills[skill],
    tier = s.rarity;
  const cue = timing[tier];
  useLayoutEffect(() => {
    const el = dialog.current!;
    el.showModal();
    el.focus({ preventScroll: true });
    return () => el.close();
  }, []);
  useLayoutEffect(() => {
    const el = dialog.current!;
    el.classList.remove("instant");
    el.scrollTop = 0;
    const reduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    if (!silent) cancel.current = fanfare(tier, reduced ? 0 : cue);
    return () => {
      cancel.current?.();
    };
  }, [cue, tier, silent, pullId]);
  function finish() {
    const el = dialog.current;
    if (!el || el.classList.contains("instant")) return;
    el.classList.add("instant");
    cancel.current?.();
  }
  return (
    <dialog
      ref={dialog}
      aria-label="獲得カード"
      onCancel={close}
      className={"reveal " + tier}
      style={{ "--cue": cue + "s" } as CSSProperties}
    >
      <div key={pullId} className="unboxing">
        <div className="pull-origin">
          <i />
          {again ? "CARD DRAW" : "CARD GET"}
          <i />
        </div>
        <button
          type="button"
          className="stage"
          onClick={finish}
          aria-label="開封演出を完了"
        >
          <Orbit level={tier === "SSR" ? 3 : tier === "R" ? 2 : 1} />
          <div className="pack" aria-hidden="true">
            <div>ℂ</div>
            <small>COMPLEX PAY</small>
          </div>
          <div className="prize">
            <Foil skill={skill} config={config} />
          </div>
        </button>
        <div className="pull-info">
          <div className="stars" aria-hidden="true">
            {Array.from(
              { length: tier === "SSR" ? 5 : tier === "R" ? 3 : 1 },
              (_, i) => (
                <i
                  key={i}
                  style={{
                    animationDelay:
                      "calc(var(--cue) + " + (0.12 + i * 0.063) + "s)",
                  }}
                >
                  ✦
                </i>
              ),
            )}
          </div>
          <h2>{s.name}</h2>
          <p>{s.effect}</p>
        </div>
      </div>
      <footer className="pull-footer" aria-live="polite">
        {again && (
          <p>
            {again.balance && (
              <>
                残高 {again.balance}
                <br />
              </>
            )}
            残り{again.left}回　{again.reason || "1回 " + again.cost}
          </p>
        )}
        <div>
          <Button variant="outline" onClick={close}>
            閉じる
          </Button>
          {again && (
            <Button disabled={!!again.reason} onClick={again.draw}>
              もう一回引く
            </Button>
          )}
        </div>
      </footer>
    </dialog>
  );
}
