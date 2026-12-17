import { useId } from "react";
import type { Skill } from "@/config/skills";

// Each mark follows the mathematical effect of the card.
const marks: Record<Skill, [string, string, string]> = {
  rotate_p60: [
    "#084e80",
    "#14d1e8",
    "M29 40a23 23 0 1 1 -1 20 M27 25l1 16 15-5 M49 50l12-19 M49 50h20",
  ],
  rotate_n60: [
    "#143b87",
    "#759bff",
    "M71 40a23 23 0 1 0 1 20 M73 25l-1 16-15-5 M51 50L39 31 M51 50H31",
  ],
  imaginary: [
    "#353899",
    "#b182ff",
    "M28 27v45h45 M38 60V38l-8 8m8-8 8 8 M39 60h22a22 22 0 0 0-22-22",
  ],
  reverse: [
    "#034b55",
    "#22d4ac",
    "M26 39h45L59 27 M74 61H29l12 12 M30 33l-5 6 5 6 M70 55l5 6-5 6",
  ],
  conjugate: [
    "#076484",
    "#23d1bf",
    "M23 50h54 M34 40l30-16v16z M34 60l30 16V60z",
  ],
  absolute: [
    "#163999",
    "#4a9fff",
    "M28 27v46 M72 27v46 M39 51l11-14 11 14-11 13z",
  ],
  euler: [
    "#5c2299",
    "#e879f9",
    "M50 22a28 28 0 1 1-.01 0 M65 33 55 55 33 67l12-22z M45 45l10 10 M50 16v9 M50 75v9",
  ],
  real_bonus: [
    "#945407",
    "#ffc144",
    "M50 24a26 26 0 1 1-.01 0 M35 50h30 M50 35v30",
  ],
  imaginary_bonus: [
    "#0645a7",
    "#53caff",
    "M24 50l26-27 26 27-26 27z M39 50h22 M50 39v22",
  ],
  dark_real: [
    "#671542",
    "#fb477e",
    "M63 28a26 26 0 1 0 8 34 M63 28a20 20 0 0 0 8 34 M36 50h20",
  ],
  dark_imaginary: [
    "#29204e",
    "#ad75ff",
    "M50 21 76 50 50 79 24 50z M39 50h22 M50 21v10 M50 69v10",
  ],
  amplifier: [
    "#974424",
    "#ff9870",
    "M22 51h9l7-16 11 35 10-46 8 27h11 M28 70h7 M65 70h7",
  ],
  complex_boost: [
    "#005665",
    "#2ee9d7",
    "M48 63 35 50Q43 28 74 24 72 51 48 63z M38 44l-13 1-6 12 16-4 M55 60l-1 13-12 7 4-17 M34 65l-9 9 M58 36a5 5 0 1 1-.01 0",
  ],
  double: ["#9a3600", "#ffb424", "M25 29l22 21-22 21 M50 29l22 21-22 21"],
  square: [
    "#7131af",
    "#ff73d8",
    "M25 35 50 22l25 13v30L50 78 25 65z M25 35l25 14 25-14 M50 49v29 M38 29l24 13",
  ],
  projection: [
    "#0e5076",
    "#68d8ff",
    "M23 71h54 M50 24v35l-12-12 M50 59l12-12 M25 60l8-27 M75 60l-8-27",
  ],
  schrodinger: [
    "#452771",
    "#ce83ff",
    "M28 47l1-20 15 10q6-2 12 0l15-10 1 20q9 25-22 26T28 47z M38 51h1 M61 51h1 M45 60l5 3 5-3 M21 56l12 3 M79 56l-12 3",
  ],
  swap: ["#1d4199", "#42ece3", "M24 36h52L62 22M76 64H24l14 14M38 49l24 2"],
  mirror: [
    "#592fad",
    "#f681e0",
    "M50 20v60M39 31L19 51l20 18zM61 31l20 20-20 18z",
  ],
  split: [
    "#0e746c",
    "#68f1af",
    "M50 78V54L26 30M25 47V29h18M50 54l24-24M57 29h18v18",
  ],
  vertical: [
    "#263493",
    "#c98afa",
    "M50 74V22L34 38M50 22l16 16M25 77h50M23 60h13M64 60h13",
  ],
  sync: [
    "#05406e",
    "#56e9fc",
    "M23 54a17 17 0 1 0 34 0 17 17 0 1 0-34 0M43 46a17 17 0 1 0 34 0 17 17 0 1 0-34 0",
  ],
  reboot: ["#974004", "#ffcc48", "M50 19v28M34 29a26 26 0 1 0 32 0"],
  cross: [
    "#91133d",
    "#ff7f75",
    "M23 23l54 54M77 23L23 77M58 23h19v19M23 58v19h19",
  ],
  merge: [
    "#793606",
    "#fedc81",
    "M24 23l26 28 26-28M50 51v27M33 62l17 16 17-16M42 23h16",
  ],
};
// Row-major positions in the two shared texture sheets.
const silver: Skill[] = [
  "absolute",
  "dark_real",
  "dark_imaginary",
  "amplifier",
  "complex_boost",
  "projection",
  "schrodinger",
  "vertical",
  "sync",
  "reboot",
  "cross",
];
const glyph: Partial<Record<Skill, string>> = {
  rotate_p60: "↺60°",
  rotate_n60: "↻60°",
  imaginary: "×i",
  reverse: "−z",
  conjugate: "z̅",
  real_bonus: "+Re",
  imaginary_bonus: "+Im",
  swap: "x⇄y",
  mirror: "−x",
  split: "+x,y",
};
const rainbow: Skill[] = ["euler", "double", "square", "merge"];
export function Art({ skill, size = 62 }: { skill: Skill; size?: number }) {
  const key = useId().replace(/:/g, "");
  const [low, light, shape] = marks[skill];
  const ssr = rainbow.includes(skill);
  const idx = (ssr ? rainbow : silver).indexOf(skill);
  const cols = ssr ? 2 : 4;
  return (
    <svg
      className="art"
      width={size}
      height={size}
      viewBox="0 0 100 100"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={key} x1="0" y1="1" x2=".72" y2="0">
          <stop stopColor="#090f28" />
          <stop offset=".47" stopColor={low} />
          <stop offset="1" stopColor={light} />
        </linearGradient>
        <linearGradient id={key + "g"} x2=".25" y2="1">
          <stop stopColor="white" />
          <stop offset=".64" stopColor="#fffee9" />
          <stop offset="1" stopColor={light} />
        </linearGradient>
      </defs>
      <rect width="100" height="100" rx="19" fill={"url(#" + key + ")"} />
      <g stroke="white" fill="none" strokeOpacity=".28">
        <rect x="5" y="5" width="90" height="90" rx="15" />
        <circle cx="50" cy="50" r="35" />
        <ellipse
          cx="50"
          cy="50"
          rx="47"
          ry="17"
          transform="rotate(-40 50 50)"
        />
      </g>
      <path fill="white" opacity=".12" d="M6 69V19Q6 6 21 6H84Z" />
      {glyph[skill] ? (
        <text
          x="50"
          y="52"
          dominantBaseline="middle"
          textAnchor="middle"
          fontWeight="800"
          fontSize={glyph[skill]!.length > 3 ? 30 : 40}
          fill="white"
          stroke={low}
          strokeWidth="3"
          paintOrder="stroke"
        >
          {glyph[skill]}
        </text>
      ) : (
        <g fill="none" strokeLinecap="round" strokeLinejoin="round">
          <path
            stroke="#0c153c"
            opacity=".4"
            strokeWidth="7"
            transform="translate(0 3)"
            d={shape}
          />
          <path stroke={"url(#" + key + "g)"} strokeWidth="5" d={shape} />
        </g>
      )}
      <path
        d="M17 11l2 6 6 2-6 2-2 6-2-6-6-2 6-2z M82 75l2 6 6 2-6 2-2 6-2-6-6-2 6-2z"
        fill="#fff"
      />
      {idx >= 0 && (
        <>
          <defs>
            <clipPath id={key + "clip"}>
              <rect width="100" height="100" rx="18" />
            </clipPath>
            <linearGradient id={key + "rim"} x2="1" y2=".7">
              {(ssr
                ? [
                    "#945aff",
                    "#a6eeff",
                    "#fff3b1",
                    "#ff9bdc",
                    "#7ee8ff",
                    "#bf79ff",
                  ]
                : ["#8ea4c9", "#ffffff", "#a3b5db", "#f7ffff", "#8fa4c9"]
              ).map((color, i, list) => (
                <stop
                  key={color + i}
                  offset={i / (list.length - 1)}
                  stopColor={color}
                />
              ))}
            </linearGradient>
          </defs>
          <image
            clipPath={"url(#" + key + "clip)"}
            href={ssr ? "/prism-ssr.webp" : "/prism-r.webp"}
            x={-(idx % cols) * 100}
            y={-Math.floor(idx / cols) * 100}
            width={cols * 100}
            height={ssr ? 200 : 300}
          />
          <rect
            x="2"
            y="2"
            width="96"
            height="96"
            rx="16"
            stroke={"url(#" + key + "rim)"}
            strokeWidth="4"
            fill="none"
          />
        </>
      )}
    </svg>
  );
}
const icons = {
  カード: "M5 6l12-3 4 15-12 3z M3 9l3 12 M11 10l4-1 M12 14l4-1",
  ショップ:
    "M3 9l2-6h14l2 6q-2 4-6 1-3 3-6 0-4 3-6-1 M5 12v9h14v-9 M10 21v-6h4v6",
  ガチャ: "M6 17h12l2 4H4z M6 17a8 8 0 1 1 12 0 M4 10h16 M9 14h6",
  ホーム: "M3 11l9-8 9 8 M5 10v11h5v-7h4v7h5V10",
  友達: "M8 4a4 4 0 1 1-.01 0 M2 21v-2a6 6 0 0 1 12 0v2 M17 6v7 M13.5 9.5h7",
  履歴: "M3 6v5h5 M3 11a9 9 0 1 1 2 7 M12 7v5l4 2",
  その他: "M5 11a1 1 0 1 0 .01 0 M12 11a1 1 0 1 0 .01 0 M19 11a1 1 0 1 0 .01 0",
  コードバトル: "M7 6l-5 6 5 6 M17 6l5 6-5 6 M14 3l-4 18",
  支払う:
    "M3 9V3h6 M15 3h6v6 M21 15v6h-6 M9 21H3v-6 M7 7h3v3H7z M14 7h3v3h-3z M7 14h3v3H7z M14 14h3v3",
  受け取る: "M3 13v7h18v-7 M12 3v12l-5-5 M12 15l5-5",
};
export function Icon({ name }: { name: string }) {
  return (
    <svg
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={icons[name as keyof typeof icons]} />
    </svg>
  );
}
