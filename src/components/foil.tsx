import type { Skill } from "@/config/skills";
import type { Config } from "@/config/game";
import { Art } from "./art";

export function Foil({ skill, config }: { skill: Skill; config: Config }) {
  const s = config.skills[skill];
  return (
    <div className={"foil foil-" + s.rarity} data-skill={skill}>
      <div className="foil-face">
        <svg className="engraving" viewBox="0 0 200 294" aria-hidden="true">
          {[false, true].map((end) => (
            <g
              key={String(end)}
              transform={end ? "rotate(180 100 147)" : undefined}
            >
              {Array.from({ length: 13 }, (_, i) => (
                <path
                  key={i}
                  d={`M-4 ${13 + i * 3} C104 ${75 - i * 2} 95 ${-35 + i * 3} 205 ${20 - i * 2}`}
                  stroke={i % 2 ? "#aa98fb" : "#5daee1"}
                  strokeWidth=".55"
                  fill="none"
                />
              ))}
            </g>
          ))}
        </svg>
        <div className="foil-label">
          <strong>{s.rarity}</strong>
          <i>ℂ Pay</i>
        </div>
        <div className="foil-gem">
          <Art skill={skill} size={212} />
          {skill === "euler" && (
            <svg
              className="complex-axis"
              aria-hidden="true"
              viewBox="0 0 200 200"
            >
              <path
                d="M10 100H191m-5-3 5 3-5 3M100 190V9l-3 5m3-5 3 5M100 100l51-48M124 100a24 24 0 0 0-7-17"
                fill="none"
                stroke="currentColor"
                strokeWidth=".9"
              />
              <text x="174" y="94">
                Re
              </text>
              <text x="107" y="15">
                Im
              </text>
              <text x="127" y="92">
                θ
              </text>
              <text x="14" y="113">
                −1
              </text>
              <text x="105" y="184">
                −i
              </text>
            </svg>
          )}
        </div>
        <div
          className="foil-title"
          style={{
            fontSize:
              (s.name.length > 10
                ? 131 / s.name.length
                : Math.min(19, 141 / s.name.length)) + "cqw",
          }}
        >
          {s.name}
        </div>
        <div className="foil-stripe" aria-hidden="true" />
      </div>
    </div>
  );
}
