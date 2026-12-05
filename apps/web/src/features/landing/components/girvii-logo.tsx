export interface GirviiLogoProps {
  className?: string;
  size?: "sm" | "md";
  inverted?: boolean;
}

export function GirviiLogo({ className = "", size = "md", inverted = false }: GirviiLogoProps) {
  const iconSize = size === "sm" ? 20 : 24;
  const textSize = size === "sm" ? "text-[16px]" : "text-[18px]";

  return (
    <span className={`inline-flex items-center gap-2.5 ${className}`}>
      <svg
        width={iconSize}
        height={iconSize}
        viewBox="0 0 24 24"
        fill="none"
        aria-hidden="true"
        className="shrink-0"
      >
        <rect
          x="1.5"
          y="1.5"
          width="21"
          height="21"
          rx="5.5"
          fill={inverted ? "#FFFFFF" : "#242824"}
        />
        <path
          d="M15.5 9.25A4.25 4.25 0 1 0 16.25 12H12.5"
          stroke={inverted ? "#242824" : "#FAF9F6"}
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx="15.75" cy="15.75" r="1.5" fill="#52765F" />
      </svg>
      <span
        className={`font-heading font-semibold tracking-tight ${textSize} ${
          inverted ? "text-white" : "text-[#20211F]"
        }`}
      >
        Girvii
      </span>
    </span>
  );
}
