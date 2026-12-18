import type { Room } from "@/lib/game/model";
import { encounter } from "@/lib/game/encounter";
export default function Encounter({
  room,
  now,
  name,
  open,
}: {
  room: Room;
  now: number;
  name?: string;
  open?: () => void;
}) {
  const current = encounter(room, now);
  if (!current) return null;
  const {
    event: { pairs, target },
    until,
    paired,
  } = current;
  const rules = room.config.encounter;
  const last = pairs.at(-1);
  const done = name && paired(name);
  return (
    <section className="rounded-2xl bg-gradient-to-br from-indigo-950 to-blue-800 text-white p-4 space-y-2 break-words">
      <div className="flex justify-between flex-wrap font-bold">
        <span>ペアチャレンジ</span>
        <span className="tabular-nums">
          あと{Math.ceil((until - now) / 1000)}秒
        </span>
      </div>
      <p>
        {done ? "参加済み" : "近くの人のギフトQRを読もう！"} 各自＋
        {rules.pair / 100}
        {rules.points ? "pt" : "i円"}
      </p>
      <div aria-live="polite">
        <progress
          className="w-full accent-emerald-400"
          aria-label="ペア成立数"
          value={Math.min(target, pairs.length)}
          max={target}
        />
        <b>
          {pairs.length}組成立　
          {pairs.length >= target
            ? "達成！全員に配布済み"
            : "目標" + target + "組で全員に"}{" "}
          ＋{rules.group / 100}
          {rules.points ? "pt" : "円"}
        </b>
        {last && (
          <p className="text-cyan-100">
            {last.a}さん × {last.b}さんがペア成立！
          </p>
        )}
      </div>
      {open && !done && (
        <button
          type="button"
          className="w-full rounded-xl bg-white text-indigo-950 min-h-11 font-bold"
          onClick={open}
        >
          ギフトQRで参加する
        </button>
      )}
    </section>
  );
}
