"use client";
import { useLayoutEffect, useEffect, useRef, useState } from "react";
import { Button } from "./ui/button";
const steps = [
  [
    "balance",
    "残高とスコア",
    "終了時に原点から一番遠い人が優勝。マイナスも虚数も、距離に含まれます。",
  ],
  [
    "pay",
    "目の前の人と売買",
    "買うときは「支払う」で相手のQRを読みます。売るときは「受け取る」でカードを選びます。",
  ],
  [
    "cards",
    "カードで残高を変える",
    "ショップで選んだりガチャで引いたりしたら、「カード」で効果を確認して使ってみよう。",
  ],
  [
    "play",
    "まずは無料スロット",
    "初回は無料で虚数が増えます。コードバトルでは、プログラムの出力を予想して勝負！",
  ],
  [
    "market",
    "市場の角度を狙う",
    "目標に角度を合わせるとボーナスが増えます。市場が変わる前に受け取りましょう。",
  ],
  [
    "friends",
    "友達と遊ぶ",
    "友達QRで登録したら、協力や対戦を試そう。この案内は「その他」から再表示できます。",
  ],
];
const flag = "cpay-tour-v1";
export default function Tour({
  replay,
  done,
}: {
  replay: boolean;
  done: () => void;
}) {
  const spot = useRef<HTMLDivElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const [index, setIndex] = useState(0);
  const [target, title, copy] = steps[index];
  useEffect(() => {
    const d = dialog.current!;
    if (!replay) {
      try {
        if (localStorage.getItem(flag)) return;
      } catch {}
    }
    const timer = setTimeout(
      () => {
        d.showModal();
        try {
          localStorage.setItem(flag, "1");
        } catch {}
      },
      replay || matchMedia("(prefers-reduced-motion: reduce)").matches
        ? 0
        : 1300,
    );
    return () => {
      clearTimeout(timer);
      d.close();
    };
  }, [replay]);
  useLayoutEffect(() => {
    const d = dialog.current!,
      shade = spot.current!,
      container = d.parentElement!;
    const node = container.querySelector<HTMLElement>(
      '[data-tour="' + target + '"]',
    );
    function align() {
      if (!node || !d.open) {
        shade.hidden = true;
        return;
      }
      const r = node.getBoundingClientRect();
      Object.assign(shade.style, {
        left: r.left - 4 + "px",
        top: r.top - 4 + "px",
        width: r.width + 8 + "px",
        height: r.height + 8 + "px",
      });
      shade.hidden = false;
    }
    function position() {
      if (!node || !d.open) {
        shade.hidden = true;
        return;
      }
      const y = d.getBoundingClientRect().bottom + 24;
      container.style.paddingBlock = y + "px 80dvh";
      window.scrollTo(
        0,
        Math.max(0, window.scrollY + node.getBoundingClientRect().top - y),
      );
      align();
    }
    const observer = new ResizeObserver(position);
    observer.observe(d);
    if (node) observer.observe(node);
    window.addEventListener("resize", position);
    window.addEventListener("scroll", align);
    position();
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", position);
      window.removeEventListener("scroll", align);
      shade.hidden = true;
      container.style.removeProperty("padding-block");
    };
  }, [target, replay]);
  function finish() {
    dialog.current?.close();
    dialog.current?.parentElement?.style.removeProperty("padding-block");
    if (spot.current) spot.current.hidden = true;
    setIndex(0);
    done();
    window.scrollTo(0, 0);
  }
  return (
    <>
      <div ref={spot} aria-hidden="true" hidden className="tour-spot" />
      <dialog
        className="walkthrough"
        ref={dialog}
        aria-label="はじめての使い方"
        onCancel={finish}
      >
        <div className="flex justify-between items-center">
          <strong className="text-primary">
            使い方　{index + 1} / {steps.length}
          </strong>
          <button className="min-h-11 text-sm" onClick={finish}>
            スキップ
          </button>
        </div>
        <div className="flex gap-1" aria-hidden>
          {steps.map(([key], i) => (
            <i
              key={key}
              className={
                "h-1 flex-1 rounded " +
                (i <= index ? "bg-primary" : "bg-slate-200")
              }
            />
          ))}
        </div>
        <div aria-live="polite" className="my-3">
          <h2 className="font-bold text-lg">{title}</h2>
          <p>{copy}</p>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <Button
            variant="outline"
            disabled={!index}
            onClick={() => setIndex(index - 1)}
          >
            戻る
          </Button>
          <Button
            onClick={() =>
              index === steps.length - 1 ? finish() : setIndex(index + 1)
            }
          >
            {index === steps.length - 1 ? "はじめる" : "次へ"}
          </Button>
        </div>
      </dialog>
    </>
  );
}
