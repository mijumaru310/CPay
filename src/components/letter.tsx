"use client";
import { useEffect, useRef, useState } from "react";
import { Button } from "./ui/button";
import { Foil } from "./foil";
import type { Player } from "@/lib/game/model";
import type { Config } from "@/config/game";

export default function Letter({
  letter,
  config,
  replay,
}: {
  replay: boolean;
  letter: NonNullable<Player["letter"]>;
  config: Config;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [opened, open] = useState(false);
  const key = "cpay-letter-" + letter.id;
  useEffect(() => {
    const d = dialog.current!;
    try {
      if (localStorage.getItem(key)) return;
    } catch {}
    d.showModal();
    return () => d.close();
  }, [key]);
  function close() {
    try {
      localStorage.setItem(key, "read");
    } catch {}
    dialog.current?.close();
  }
  return (
    <>
      {replay && (
        <Button
          variant="outline"
          onClick={() => {
            open(false);
            dialog.current?.showModal();
          }}
        >
          届いた手紙を見る
        </Button>
      )}
      <dialog
        ref={dialog}
        className={"mail" + (opened ? " opened" : "")}
        onCancel={close}
        aria-label="協力の手紙"
      >
        <p className="font-bold tracking-widest">✦　協力成功　✦</p>
        <h2>{letter.name}さんとの協力報酬</h2>
        <button
          className="envelope"
          aria-label="手紙を開く"
          disabled={opened}
          onClick={() => open(true)}
        >
          <span className="paper">
            {opened && <Foil skill={letter.skill} config={config} />}
          </span>
          <span className="flap" />
          <span className="seal">ℂ</span>
        </button>
        {opened ? (
          <div className="gift" aria-live="polite">
            <strong>＋{letter.amount / 100}i円</strong>
            <p>{config.skills[letter.skill].name} × 1</p>
            <small>協力成功時に残高と手持ちに追加しました</small>
            <Button onClick={close}>閉じる</Button>
          </div>
        ) : (
          <Button onClick={() => open(true)}>封を開ける</Button>
        )}
      </dialog>
    </>
  );
}
