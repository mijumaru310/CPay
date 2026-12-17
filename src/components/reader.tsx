"use client";
import { useEffect, useRef, useState } from "react";
import { Button } from "./ui/button";
import { request, message } from "@/lib/client";
import type { Skill } from "@/config/skills";
import type { View } from "@/lib/game/model";
import { format, shortage, subtract } from "@/lib/complex";

function Camera({
  read,
  stop,
}: {
  read: (v: string) => void;
  stop: (v: string) => void;
}) {
  const video = useRef<HTMLVideoElement>(null);
  const onRead = useRef(read),
    onStop = useRef(stop);
  useEffect(() => {
    onRead.current = read;
    onStop.current = stop;
  });
  useEffect(() => {
    let stream: MediaStream | undefined,
      closed = false,
      timer: number;
    async function start() {
      const el = video.current!;
      stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "environment" },
        audio: false,
      });
      if (closed) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      el.srcObject = stream;
      await el.play();
      const { default: scan } = await import("jsqr");
      const canvas = document.createElement("canvas"),
        ctx = canvas.getContext("2d", { willReadFrequently: true })!;
      function frame() {
        if (closed) return;
        if (el.videoWidth) {
          canvas.width = 480;
          canvas.height = Math.round((480 * el.videoHeight) / el.videoWidth);
          ctx.drawImage(el, 0, 0, canvas.width, canvas.height);
          const result = scan(
            ctx.getImageData(0, 0, canvas.width, canvas.height).data,
            canvas.width,
            canvas.height,
          );
          if (result) {
            onRead.current(result.data);
            return;
          }
        }
        timer = window.setTimeout(frame, 180);
      }
      frame();
    }
    start().catch(() => {
      if (!closed)
        onStop.current("カメラを利用できません。コードを入力してください");
    });
    return () => {
      closed = true;
      window.clearTimeout(timer);
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, []);
  return (
    <video
      className="rounded-2xl w-full max-h-64 bg-black"
      ref={video}
      playsInline
      muted
    />
  );
}
export default function Reader({
  view,
  friend,
  submit,
}: {
  view: View;
  friend: boolean;
  submit: (kind: string, code: string) => void;
}) {
  const [camera, scan] = useState(!friend),
    [code, setCode] = useState(""),
    [error, show] = useState("");
  const [offer, setOffer] = useState<{
    name: string;
    skill: Skill | null;
    code: string;
  }>();
  const { room, me } = view;
  async function read(raw: string) {
    scan(false);
    show("");
    setOffer(undefined);
    const prefix = location.origin + "/g/" + room.id + "#";
    const value = (
      raw.startsWith(prefix)
        ? raw.slice(prefix.length).replace(/^(pay|gift|duel|friend)=/, "")
        : raw
    )
      .trim()
      .toUpperCase();
    if (!/^[A-F0-9]{12}$/.test(value)) {
      show(
        "同じ試合の" + (friend ? "友達" : "取引") + "コードを入力してください",
      );
      return;
    }
    try {
      const info = await request<{
        mode?: string;
        name: string;
        skill: Skill | null;
      }>("games/" + room.id + "/lookup", { code: value });
      if (room.config.arcade) {
        submit(
          info.mode === "gift"
            ? "takeGift"
            : info.mode === "duel"
              ? "joinDuel"
              : "buy",
          value,
        );
        return;
      }
      if (Boolean(info.skill) === friend) {
        show("QRの種類が違います");
        return;
      }
      setOffer({ ...info, code: value });
    } catch (e) {
      show(message(e));
    }
  }
  const skill = offer?.skill && room.config.skills[offer.skill];
  const reason = skill && shortage(me!.balance, skill.trade);
  return (
    <div className="box">
      <h2>
        {room.config.arcade
          ? "QRを読み取る"
          : friend
            ? "友達に申請する"
            : "支払う"}
      </h2>
      {room.config.arcade ? (
        <p className="market-preview">
          購入するカードのQRコードを読み取ると即支払い（
          {room.config.arcade.cashback * 100}
          %還元）。対戦は相手の掛け金で即開始、ギフトは即受取です。金額を相手の画面で先に確認してください。
        </p>
      ) : (
        !friend && (
          <p className="market-preview">
            売る人に「受け取る」で購入するカードのQRコードを表示してもらい、下の「QRを読み取る」でスキャンしてください。カード名と金額を確認してから支払います。
          </p>
        )
      )}
      {camera ? (
        <Camera
          read={read}
          stop={(msg) => {
            scan(false);
            show(msg);
          }}
        />
      ) : (
        <Button
          variant="outline"
          onClick={() => {
            scan(true);
            setOffer(undefined);
          }}
        >
          QRを読み取る
        </Button>
      )}
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          read(code);
        }}
      >
        <input
          className="flex-1"
          placeholder="12桁のコード"
          aria-label="コード"
          value={code}
          onChange={(e) => {
            setCode(e.target.value);
            setOffer(undefined);
          }}
        />
        <Button variant="outline">
          {room.config.arcade ? "実行" : "確認"}
        </Button>
      </form>
      {error && <p role="alert">{error}</p>}
      {offer && (
        <div className="bg-slate-50 rounded-xl p-4 space-y-3">
          <strong>{offer.name} さん</strong>
          {skill && (
            <>
              <p>
                {skill.name} ・ {skill.effect}
              </p>
              <b>{format(skill.trade)}</b>
              <p>
                {reason ||
                  format(me!.balance) +
                    " → " +
                    format(subtract(me!.balance, skill.trade))}
              </p>
            </>
          )}
          <Button
            disabled={!!reason}
            onClick={() => {
              submit(friend ? "request" : "buy", offer.code);
              setOffer(undefined);
            }}
          >
            {skill ? format(skill.trade) + "を支払う" : "友達申請を送る"}
          </Button>
        </div>
      )}
    </div>
  );
}
