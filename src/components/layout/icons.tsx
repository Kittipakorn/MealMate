type IconProps = { className?: string };

const baseProps = {
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.6,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
  "aria-hidden": true,
};

export function HomeIcon({ className }: IconProps) {
  return (
    <svg {...baseProps} className={className}>
      <path d="M4 10.5 12 4l8 6.5" />
      <path d="M6.5 9.5V20h11V9.5" />
      <path d="M10 20v-5h4v5" />
    </svg>
  );
}

export function BowlIcon({ className }: IconProps) {
  return (
    <svg {...baseProps} className={className}>
      <path d="M3.5 11h17" />
      <path d="M4.5 11a7.5 7.5 0 0 0 15 0" />
      <path d="M9 7.5c0-1.6 1-2.7 2.8-3.2.2 1.9-.9 3.2-2.8 3.2Z" />
      <path d="M8 20h8" />
    </svg>
  );
}

export function TargetIcon({ className }: IconProps) {
  return (
    <svg {...baseProps} className={className}>
      <circle cx="12" cy="12" r="8" />
      <circle cx="12" cy="12" r="4" />
      <circle cx="12" cy="12" r="1" />
    </svg>
  );
}

export function ScaleIcon({ className }: IconProps) {
  return (
    <svg {...baseProps} className={className}>
      <rect x="4" y="4" width="16" height="16" rx="4" />
      <path d="M8.5 14.5a4.5 4.5 0 0 1 7 0" />
      <path d="M12 10.5v2" />
    </svg>
  );
}

export function ChartIcon({ className }: IconProps) {
  return (
    <svg {...baseProps} className={className}>
      <path d="M4 19V5" />
      <path d="M4 19h16" />
      <path d="M8 15l3.5-4 3 2.5L19 8" />
    </svg>
  );
}

export function LogoutIcon({ className }: IconProps) {
  return (
    <svg {...baseProps} className={className}>
      <path d="M14 5H7a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h7" />
      <path d="M17 8.5 20.5 12 17 15.5" />
      <path d="M10 12h10" />
    </svg>
  );
}

export function LeafMark({ className }: IconProps) {
  return (
    <svg {...baseProps} strokeWidth={1.7} className={className}>
      <path d="M12 20c-4.4 0-7.5-2.9-7.5-7 0-4.6 3.6-8 8.5-8.5 1 0 2 .1 3 .4-.4 4.9-3.3 8.1-8 9.1" />
      <path d="M12 20c0-2.4.8-4.4 2.4-6.1" />
    </svg>
  );
}
