import type { Balance } from "@/lib/complex";
export default function Plane({
  points,
  trail = false,
  scalePoints = points,
  target,
  justRange,
  size = 200,
}: {
  points: Balance[];
  trail?: boolean;
  scalePoints?: Balance[];
  target?: number;
  justRange?: number;
  size?: number;
}) {
  const extent = Math.max(1, ...scalePoints.map((z) => Math.hypot(z.re, z.im)));
  const x = (d: number) => 85 * Math.cos((d * Math.PI) / 180),
    y = (d: number) => -85 * Math.sin((d * Math.PI) / 180);
  return (
    <svg
      width={size}
      viewBox="-102 -102 204 204"
      className="max-w-full mx-auto"
      aria-label="複素平面"
      role="img"
    >
      {[28, 56, 85].map((r) => (
        <circle
          key={r}
          r={r}
          fill="none"
          stroke="#cbd5e1"
          strokeDasharray="3 3"
        />
      ))}
      {target !== undefined && (
        <path
          d={[
            "M0 0 L",
            x(target - 30),
            y(target - 30),
            "A85 85 0 0 0",
            x(target + 30),
            y(target + 30),
            "Z",
          ].join(" ")}
          fill="#d4f6e6"
          stroke="#00a975"
        />
      )}
      {target !== undefined && justRange !== undefined && justRange > 0 && (
        <path
          d={[
            "M0 0 L",
            x(target - justRange),
            y(target - justRange),
            "A85 85 0 0 0",
            x(target + justRange),
            y(target + justRange),
            "Z",
          ].join(" ")}
          fill="#fef08a"
          stroke="#ca8a04"
        />
      )}
      <path d="M-90 0H90 M0 -90V90" stroke="#94a3b8" />
      <g fontSize="10" fill="#64748b">
        <text x="88" y="-5">
          Re
        </text>
        <text x="5" y="-89">
          Im
        </text>
        <text x="-9" y="11">
          0
        </text>
      </g>
      {trail && (
        <polyline
          points={points
            .map((z) => [(76 * z.re) / extent, (-76 * z.im) / extent].join(","))
            .join(" ")}
          fill="none"
          stroke="#2371ae"
          strokeWidth="2"
        />
      )}
      {points.map((z, i) => {
        const a = (76 * z.re) / extent,
          b = (-76 * z.im) / extent;
        return (
          <g key={i}>
            {!trail && points.length === 1 && (
              <line
                x1="0"
                y1="0"
                x2={a}
                y2={b}
                stroke="#d71936"
                strokeWidth={2}
              />
            )}
            <circle
              cx={a}
              cy={b}
              r={trail && i === 0 ? 6 : trail && i < points.length - 1 ? 2 : 4}
              fill={trail && i < points.length - 1 ? "#1769ae" : "#d71936"}
              stroke="white"
            />
          </g>
        );
      })}
    </svg>
  );
}
