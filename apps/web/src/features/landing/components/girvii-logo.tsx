import * as React from "react";

type Tone = "light" | "dark";

const COLORS = {
  light: { g: "#242824", bar: "#365D49", text: "#20211F" },
  dark: { g: "#FAF9F6", bar: "#8FB59C", text: "#FAF9F6" },
} as const;

const G_PATH = "M40 12H26A14 14 0 0 0 12 26V38A14 14 0 0 0 26 52H38A14 14 0 0 0 52 38V28.5";
const BAR_PATH = "M48.5 32H33";

interface MarkProps extends React.SVGProps<SVGSVGElement> {
  /** Pixel size of the mark. */
  size?: number;
  /** "light" = for light backgrounds, "dark" = for dark backgrounds. */
  tone?: Tone;
}

/** The Girvii "G" on its own. Use for avatars, tiles and tight spaces. */
export function GirviiMark({ size = 32, tone = "light", ...props }: MarkProps) {
  const c = COLORS[tone];
  return (
    <svg
      viewBox="0 0 64 64"
      width={size}
      height={size}
      fill="none"
      aria-hidden="true"
      className="shrink-0"
      {...props}
    >
      <path d={G_PATH} stroke={c.g} strokeWidth={7} />
      <path d={BAR_PATH} stroke={c.bar} strokeWidth={7} />
    </svg>
  );
}

/** The mark inside a dark rounded tile. Use for app icon style placements. */
export function GirviiTile({ size = 32, ...props }: Omit<MarkProps, "tone">) {
  return (
    <svg
      viewBox="0 0 64 64"
      width={size}
      height={size}
      fill="none"
      aria-hidden="true"
      className="shrink-0"
      {...props}
    >
      <rect width="64" height="64" rx="14" fill="#242824" />
      <g transform="translate(10 10) scale(0.6875)">
        <path d={G_PATH} stroke="#FAF9F6" strokeWidth={7} />
        <path d={BAR_PATH} stroke="#8FB59C" strokeWidth={7} />
      </g>
    </svg>
  );
}

export interface GirviiLogoProps {
  tone?: Tone;
  /** Height of the mark in px, or "sm" (24px) / "md" (28px). The wordmark scales with it. */
  size?: number | "sm" | "md";
  inverted?: boolean;
  className?: string;
}

/** Mark plus "Girvii" wordmark. Wordmark inherits your heading font. */
export function GirviiLogo({ tone, size = 28, inverted = false, className }: GirviiLogoProps) {
  const resolvedTone: Tone = tone ?? (inverted ? "dark" : "light");
  const px = size === "sm" ? 24 : size === "md" ? 28 : size;

  return (
    <span className={`inline-flex items-center ${className ?? ""}`} style={{ gap: px * 0.3 }}>
      <GirviiMark size={px} tone={resolvedTone} />
      <span
        className="font-heading font-semibold"
        style={{
          fontSize: px * 0.75,
          lineHeight: 1,
          letterSpacing: "-0.04em",
          color: COLORS[resolvedTone].text,
        }}
      >
        Girvii
      </span>
    </span>
  );
}
