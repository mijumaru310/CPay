"use client";
import { useEffect, useState, useRef } from "react";
import { Art } from "./art";
import { Button } from "./ui/button";
import type { Room } from "@/lib/game/model";
export default function Lobby({ room, name }: { room: Room; name: string }) {
  const c = room.config;
  const tips = [
    [
      "rotate_p60",
      "最初の市場を狙おう",
      "ROTATE +60 で残高を回転。目標と角度が合えば、市場でもらえるスコアは＋" +
        c.market.hit / 100 +
        "。",
    ],
    ...(c.slot
      ? [
          [
            "imaginary_bonus",
            "虚数を手に入れよう",
            "ビットスロットの初回は無料。縦方向に残高を増やして、虚部で買い物してみよう。",
          ] as const,
        ]
      : []),
    [
      "absolute",
      "マイナスでも優勝できる",
      "スコアは原点からの距離。−900i円と900円はどちらも900点！",
    ],
    [
      "real_bonus",
      "近くの人と交換しよう",
      "売る人は「受け取る」でQRを表示。買う人は「支払う」から読み取ります。",
    ],
    [
      "euler",
      "ガチャの支払いは2通り",
      "実部か虚部の好きな方から払えます。両方合わせて" +
        c.draw.limit +
        "回まで。",
    ],
  ] as const;
  const [page, go] = useState(0),
    [auto, setAuto] = useState<boolean>();
  const length = tips.length;
  const touch = useRef<{ x: number; y: number } | null>(null);
  function move(delta: number) {
    setAuto(false);
    go((n) => (n + delta + length) % length);
  }
  useEffect(() => {
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const change = () => setAuto(!motion.matches);
    const timer = setTimeout(change, 0);
    motion.addEventListener("change", change);
    return () => {
      clearTimeout(timer);
      motion.removeEventListener("change", change);
    };
  }, []);
  useEffect(() => {
    if (!auto) return;
    const timer = setInterval(() => go((n) => (n + 1) % length), 6000);
    return () => clearInterval(timer);
  }, [auto, length]);
  const [skill, title, body] = tips[page];
  return (
    <section className="box text-center">
      <h1>{name} さん、参加完了</h1>
      <b className="block">{room.count} 人が待機中</b>
      <p>開始すると自動で画面が切り替わります。</p>
      <div
        className="lobby"
        style={{ touchAction: "pan-y pinch-zoom" }}
        onTouchStart={(e) => {
          const t = e.touches[0];
          touch.current =
            e.touches.length === 1 ? { x: t.clientX, y: t.clientY } : null;
        }}
        onTouchCancel={() => {
          touch.current = null;
        }}
        onTouchEnd={(e) => {
          const start = touch.current;
          touch.current = null;
          if (!start || e.touches.length) return;
          const t = e.changedTouches[0],
            dx = t.clientX - start.x;
          if (
            Math.abs(dx) >= 42 &&
            Math.abs(dx) > Math.abs(t.clientY - start.y) * 1.4
          )
            move(dx < 0 ? 1 : -1);
        }}
      >
        <div className="loading-line" />
        <div key={page} className="tip">
          <b>
            PLAY TIPS　{page + 1} / {length}
          </b>
          <Art skill={skill} size={114} />
          <h2>{title}</h2>
          <p>{body}</p>
        </div>
      </div>
      <div className="flex justify-between gap-1">
        <Button variant="outline" onClick={() => move(-1)}>
          前へ
        </Button>
        <Button variant="outline" onClick={() => setAuto(!auto)}>
          {auto ? "一時停止" : "自動再生"}
        </Button>
        <Button variant="outline" onClick={() => move(1)}>
          次へ
        </Button>
      </div>
    </section>
  );
}
