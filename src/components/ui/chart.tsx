import { cn } from "@/lib/utils";

const WIDTH = 340;
const HEIGHT = 150;
const PADDING = { top: 18, right: 8, bottom: 26, left: 8 };

export function BarChart({
  data,
  goal,
  unit,
  ariaLabel,
  className,
}: {
  data: Array<{ label: string; value: number }>;
  goal?: number | null;
  unit?: string;
  ariaLabel: string;
  className?: string;
}) {
  const max = Math.max(goal ?? 0, ...data.map((point) => point.value), 1);
  const innerWidth = WIDTH - PADDING.left - PADDING.right;
  const innerHeight = HEIGHT - PADDING.top - PADDING.bottom;
  const slot = innerWidth / Math.max(data.length, 1);
  const barWidth = Math.min(slot * 0.58, 26);
  const y = (value: number) => PADDING.top + innerHeight - (value / max) * innerHeight;

  return (
    <svg
      viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
      role="img"
      aria-label={ariaLabel}
      className={cn("h-auto w-full", className)}
    >
      {[0.25, 0.5, 0.75, 1].map((ratio) => (
        <line
          key={ratio}
          x1={PADDING.left}
          x2={WIDTH - PADDING.right}
          y1={y(max * ratio)}
          y2={y(max * ratio)}
          className="stroke-line"
          strokeWidth="1"
          strokeDasharray={ratio === 1 ? undefined : "3 5"}
        />
      ))}

      {goal ? (
        <>
          <line
            x1={PADDING.left}
            x2={WIDTH - PADDING.right}
            y1={y(goal)}
            y2={y(goal)}
            className="stroke-accent"
            strokeWidth="1.4"
            strokeDasharray="6 4"
          />
          <text x={WIDTH - PADDING.right} y={y(goal) - 4} textAnchor="end" className="fill-accent text-[8px]">
            เป้าหมาย
          </text>
        </>
      ) : null}

      {data.map((point, index) => {
        const x = PADDING.left + slot * index + (slot - barWidth) / 2;
        const height = Math.max((point.value / max) * innerHeight, point.value > 0 ? 2 : 0);
        const top = PADDING.top + innerHeight - height;
        return (
          <g key={`${point.label}-${index}`}>
            <rect
              x={x}
              y={top}
              width={barWidth}
              height={height}
              rx="5"
              className={point.value > 0 ? "fill-accent" : "fill-line"}
            >
              <title>
                {point.label}: {round(point.value)}
                {unit ? ` ${unit}` : ""}
              </title>
            </rect>
            {point.value > 0 && (
              <text
                x={x + barWidth / 2}
                y={top - 4}
                textAnchor="middle"
                className="fill-muted text-[8px] tabular-nums"
              >
                {Math.round(point.value)}
              </text>
            )}
            <text
              x={x + barWidth / 2}
              y={HEIGHT - 8}
              textAnchor="middle"
              className="fill-muted text-[8px]"
            >
              {point.label}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

export function LineChart({
  points,
  unit,
  ariaLabel,
  goal,
  className,
}: {
  points: Array<{ label: string; value: number }>;
  unit?: string;
  ariaLabel: string;
  goal?: number | null;
  className?: string;
}) {
  if (points.length === 0) {
    return <p className="py-8 text-center text-sm text-muted">ยังไม่มีข้อมูลสำหรับกราฟ</p>;
  }

  const values = points.map((point) => point.value);
  const rawMin = Math.min(...values, goal ?? Infinity);
  const rawMax = Math.max(...values, goal ?? -Infinity);
  const pad = Math.max((rawMax - rawMin) * 0.15, 0.5);
  const min = rawMin - pad;
  const max = rawMax + pad;
  const innerWidth = WIDTH - PADDING.left - PADDING.right;
  const innerHeight = HEIGHT - PADDING.top - PADDING.bottom;
  const step = points.length > 1 ? innerWidth / (points.length - 1) : 0;
  const x = (index: number) =>
    points.length > 1 ? PADDING.left + step * index : PADDING.left + innerWidth / 2;
  const y = (value: number) => PADDING.top + innerHeight - ((value - min) / (max - min)) * innerHeight;

  const line = points.map((point, index) => `${x(index)},${y(point.value)}`).join(" ");

  return (
    <svg
      viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
      role="img"
      aria-label={ariaLabel}
      className={cn("h-auto w-full", className)}
    >
      {[0, 0.5, 1].map((ratio) => (
        <line
          key={ratio}
          x1={PADDING.left}
          x2={WIDTH - PADDING.right}
          y1={PADDING.top + innerHeight * ratio}
          y2={PADDING.top + innerHeight * ratio}
          className="stroke-line"
          strokeWidth="1"
          strokeDasharray="3 5"
        />
      ))}

      {goal ? (
        <line
          x1={PADDING.left}
          x2={WIDTH - PADDING.right}
          y1={y(goal)}
          y2={y(goal)}
          className="stroke-accent"
          strokeWidth="1.4"
          strokeDasharray="6 4"
        />
      ) : null}

      {points.length > 1 && (
        <polyline
          points={line}
          fill="none"
          className="stroke-accent"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      )}

      {points.map((point, index) => (
        <g key={`${point.label}-${index}`}>
          <circle cx={x(index)} cy={y(point.value)} r={points.length > 1 ? 3.2 : 5} className="fill-accent">
            <title>
              {point.label}: {round(point.value)}
              {unit ? ` ${unit}` : ""}
            </title>
          </circle>
          {(index === 0 || index === points.length - 1) && (
            <text
              x={x(index)}
              y={HEIGHT - 8}
              textAnchor={index === 0 ? "start" : "end"}
              className="fill-muted text-[8px]"
            >
              {point.label}
            </text>
          )}
        </g>
      ))}

      <text x={PADDING.left} y={12} className="fill-muted text-[8px]">
        สูงสุด {round(rawMax)}
        {unit ? ` ${unit}` : ""}
      </text>
      <text x={WIDTH - PADDING.right} y={12} textAnchor="end" className="fill-muted text-[8px]">
        ต่ำสุด {round(rawMin)}
        {unit ? ` ${unit}` : ""}
      </text>
    </svg>
  );
}

function round(value: number): number {
  return Math.round(value * 10) / 10;
}
