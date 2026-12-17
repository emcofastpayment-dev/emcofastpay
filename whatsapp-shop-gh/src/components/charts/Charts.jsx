// src/components/charts/Charts.jsx
import { useState } from "react";

/* ================================================================
   AreaChartSVG — smooth area, hover tooltip
   ================================================================ */
export function AreaChartSVG({ data, height = 240, formatValue }) {
  const [hover, setHover] = useState(null);
  const W = 640;
  const H = height;
  const PAD_L = 44;
  const PAD_R = 12;
  const PAD_T = 12;
  const PAD_B = 32;
  const innerW = W - PAD_L - PAD_R;
  const innerH = H - PAD_T - PAD_B;

  const values = data.map((d) => d.value);
  const max = Math.max(...values, 1);
  const niceMax = niceCeil(max);

  const pts = data.map((d, i) => {
    const x = PAD_L + (i / Math.max(1, data.length - 1)) * innerW;
    const y = PAD_T + innerH - (d.value / niceMax) * innerH;
    return [x, y, d];
  });

  const pathD = smoothPath(pts);
  const areaD =
    pts.length > 0
      ? `${pathD} L ${pts[pts.length - 1][0]} ${PAD_T + innerH} L ${pts[0][0]} ${PAD_T + innerH} Z`
      : "";

  const ticks = [0, 0.25, 0.5, 0.75, 1].map((t) => ({
    v: niceMax * t,
    y: PAD_T + innerH - t * innerH,
  }));

  return (
    <div className="w-full">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="w-full h-auto"
        onMouseLeave={() => setHover(null)}
      >
        <defs>
          <linearGradient id="areaGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#0ea5e9" stopOpacity="0.30" />
            <stop offset="100%" stopColor="#0ea5e9" stopOpacity="0" />
          </linearGradient>
        </defs>
        {ticks.map((t, i) => (
          <g key={i}>
            <line
              x1={PAD_L}
              x2={W - PAD_R}
              y1={t.y}
              y2={t.y}
              stroke="#e5e7eb"
              strokeDasharray="3 3"
            />
            <text
              x={PAD_L - 6}
              y={t.y + 4}
              textAnchor="end"
              fontSize="10"
              fill="#94a3b8"
            >
              {compactGHS(t.v)}
            </text>
          </g>
        ))}
        {areaD && <path d={areaD} fill="url(#areaGrad)" />}
        {pathD && (
          <path
            d={pathD}
            fill="none"
            stroke="#0284c7"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )}
        {pts.map((p, i) => (
          <text
            key={i}
            x={p[0]}
            y={H - 10}
            textAnchor="middle"
            fontSize="10"
            fill="#64748b"
          >
            {p[2].label}
          </text>
        ))}
        {pts.map((p, i) => {
          const w = innerW / Math.max(1, data.length);
          const x0 = PAD_L + i * w - w / 2;
          return (
            <rect
              key={`h${i}`}
              x={Math.max(PAD_L, x0)}
              y={PAD_T}
              width={Math.min(w, PAD_R + PAD_L + innerW - x0)}
              height={innerH}
              fill="transparent"
              onMouseEnter={() => setHover(i)}
            />
          );
        })}
        {hover !== null && pts[hover] && (
          <g pointerEvents="none">
            <line
              x1={pts[hover][0]}
              x2={pts[hover][0]}
              y1={PAD_T}
              y2={PAD_T + innerH}
              stroke="#0284c7"
              strokeDasharray="3 3"
              opacity="0.4"
            />
            <circle
              cx={pts[hover][0]}
              cy={pts[hover][1]}
              r="4"
              fill="#0284c7"
              stroke="#ffffff"
              strokeWidth="2"
            />
            <TooltipSVG
              x={pts[hover][0]}
              y={pts[hover][1]}
              text={`${pts[hover][2].label}: ${
                formatValue ? formatValue(pts[hover][2].value) : pts[hover][2].value
              }`}
              W={W}
            />
          </g>
        )}
      </svg>
    </div>
  );
}

/* ================================================================
   LineChartSVG — line + dots, hover tooltip
   ================================================================ */
export function LineChartSVG({ data, dataKey, height = 240 }) {
  const [hover, setHover] = useState(null);
  const W = 640;
  const H = height;
  const PAD_L = 40;
  const PAD_R = 12;
  const PAD_T = 12;
  const PAD_B = 32;
  const innerW = W - PAD_L - PAD_R;
  const innerH = H - PAD_T - PAD_B;

  const values = data.map((d) => d[dataKey] || 0);
  const max = Math.max(...values, 1);
  const niceMax = niceCeil(max);

  const pts = data.map((d, i) => {
    const x = PAD_L + (i / Math.max(1, data.length - 1)) * innerW;
    const y = PAD_T + innerH - ((d[dataKey] || 0) / niceMax) * innerH;
    return [x, y, d];
  });

  const pathD = pts.map((p, i) => `${i === 0 ? "M" : "L"} ${p[0]} ${p[1]}`).join(" ");

  const ticks = [0, 0.25, 0.5, 0.75, 1].map((t) => ({
    v: niceMax * t,
    y: PAD_T + innerH - t * innerH,
  }));

  return (
    <div className="w-full">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="w-full h-auto"
        onMouseLeave={() => setHover(null)}
      >
        {ticks.map((t, i) => (
          <g key={i}>
            <line
              x1={PAD_L}
              x2={W - PAD_R}
              y1={t.y}
              y2={t.y}
              stroke="#e5e7eb"
              strokeDasharray="3 3"
            />
            <text
              x={PAD_L - 6}
              y={t.y + 4}
              textAnchor="end"
              fontSize="10"
              fill="#94a3b8"
            >
              {Math.round(t.v)}
            </text>
          </g>
        ))}
        {pathD && (
          <path
            d={pathD}
            fill="none"
            stroke="#10b981"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )}
        {pts.map((p, i) => (
          <circle
            key={i}
            cx={p[0]}
            cy={p[1]}
            r={3}
            fill="#10b981"
            stroke="#ffffff"
            strokeWidth="1.5"
          />
        ))}
        {pts.map((p, i) => (
          <text
            key={i}
            x={p[0]}
            y={H - 10}
            textAnchor="middle"
            fontSize="10"
            fill="#64748b"
          >
            {p[2].label}
          </text>
        ))}
        {pts.map((p, i) => {
          const w = innerW / Math.max(1, data.length);
          const x0 = PAD_L + i * w - w / 2;
          return (
            <rect
              key={`h${i}`}
              x={Math.max(PAD_L, x0)}
              y={PAD_T}
              width={Math.min(w, PAD_R + PAD_L + innerW - x0)}
              height={innerH}
              fill="transparent"
              onMouseEnter={() => setHover(i)}
            />
          );
        })}
        {hover !== null && pts[hover] && (
          <g pointerEvents="none">
            <line
              x1={pts[hover][0]}
              x2={pts[hover][0]}
              y1={PAD_T}
              y2={PAD_T + innerH}
              stroke="#10b981"
              strokeDasharray="3 3"
              opacity="0.4"
            />
            <circle
              cx={pts[hover][0]}
              cy={pts[hover][1]}
              r="5"
              fill="#10b981"
              stroke="#ffffff"
              strokeWidth="2"
            />
            <TooltipSVG
              x={pts[hover][0]}
              y={pts[hover][1]}
              text={`${pts[hover][2].label}: ${pts[hover][2][dataKey]} orders`}
              W={W}
            />
          </g>
        )}
      </svg>
    </div>
  );
}

/* ================================================================
   DonutSVG — hover-highlight arcs
   ================================================================ */
export function DonutSVG({ data, height = 200 }) {
  const [hover, setHover] = useState(null);
  const total = data.reduce((s, d) => s + d.value, 0);
  const cx = height / 2;
  const cy = height / 2;
  const R = height / 2 - 12;
  const r = R * 0.62;

  if (total === 0) {
    return (
      <div
        className="grid place-items-center text-xs text-ink-400"
        style={{ height }}
      >
        No data yet
      </div>
    );
  }

  let acc = 0;
  const arcs = data.map((d) => {
    const startAngle = (acc / total) * Math.PI * 2 - Math.PI / 2;
    acc += d.value;
    const endAngle = (acc / total) * Math.PI * 2 - Math.PI / 2;
    const gap = 0.02;
    const a0 = startAngle + gap / 2;
    const a1 = endAngle - gap / 2;
    const large = a1 - a0 > Math.PI ? 1 : 0;
    const x0 = cx + R * Math.cos(a0);
    const y0 = cy + R * Math.sin(a0);
    const x1 = cx + R * Math.cos(a1);
    const y1 = cy + R * Math.sin(a1);
    const xi0 = cx + r * Math.cos(a0);
    const yi0 = cy + r * Math.sin(a0);
    const xi1 = cx + r * Math.cos(a1);
    const yi1 = cy + r * Math.sin(a1);
    const d_ = [
      `M ${x0} ${y0}`,
      `A ${R} ${R} 0 ${large} 1 ${x1} ${y1}`,
      `L ${xi1} ${yi1}`,
      `A ${r} ${r} 0 ${large} 0 ${xi0} ${yi0}`,
      "Z",
    ].join(" ");
    return { d: d_, color: d.color, name: d.name, value: d.value };
  });

  const center = hover !== null ? data[hover] : null;

  return (
    <div className="w-full flex justify-center">
      <svg
        viewBox={`0 0 ${height} ${height}`}
        style={{ width: height, height }}
        onMouseLeave={() => setHover(null)}
      >
        {arcs.map((a, i) => (
          <path
            key={i}
            d={a.d}
            fill={a.color}
            opacity={hover === null || hover === i ? 1 : 0.55}
            onMouseEnter={() => setHover(i)}
          />
        ))}
        <text
          x={cx}
          y={cy - 2}
          textAnchor="middle"
          fontSize="20"
          fontWeight="600"
          fill="#0f172a"
        >
          {center ? center.value : total}
        </text>
        <text
          x={cx}
          y={cy + 16}
          textAnchor="middle"
          fontSize="10"
          fill="#64748b"
        >
          {center ? center.name : "total"}
        </text>
      </svg>
    </div>
  );
}

/* ================================================================
   Shared helpers
   ================================================================ */
function TooltipSVG({ x, y, text, W }) {
  const w = Math.max(90, text.length * 6);
  const h = 26;
  const tx = Math.min(Math.max(8, x - w / 2), W - w - 8);
  const ty = Math.max(4, y - h - 12);
  return (
    <g>
      <rect x={tx} y={ty} width={w} height={h} rx={6} fill="#0f172a" opacity="0.92" />
      <text
        x={tx + w / 2}
        y={ty + 17}
        textAnchor="middle"
        fontSize="11"
        fill="#ffffff"
      >
        {text}
      </text>
    </g>
  );
}

function smoothPath(pts) {
  if (pts.length === 0) return "";
  if (pts.length === 1) return `M ${pts[0][0]} ${pts[0][1]}`;
  let d = `M ${pts[0][0]} ${pts[0][1]}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const [x0, y0] = pts[i];
    const [x1, y1] = pts[i + 1];
    const mx = (x0 + x1) / 2;
    d += ` C ${mx} ${y0}, ${mx} ${y1}, ${x1} ${y1}`;
  }
  return d;
}

function niceCeil(n) {
  if (n <= 10) return 10;
  const pow = Math.pow(10, Math.floor(Math.log10(n)));
  const base = n / pow;
  let nice = 1;
  if (base <= 1) nice = 1;
  else if (base <= 2) nice = 2;
  else if (base <= 5) nice = 5;
  else nice = 10;
  return nice * pow;
}

function compactGHS(v) {
  if (v >= 1000) return `${Math.round(v / 100) / 10}k`;
  return String(Math.round(v));
}