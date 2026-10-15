import * as React from "react";
import { Link } from "react-router-dom";

import { cn } from "../../lib/utils.js";

interface BrandLogoProps {
  collapsed?: boolean;
  to?: string;
  className?: string;
  showWordmark?: boolean;
}

export function BrandLogo({
  collapsed = false,
  to = "/app",
  className,
  showWordmark = true,
}: BrandLogoProps) {
  const content = (
    <div className={cn("inline-flex select-none items-center gap-2.5", className)}>
      <div className="shadow-xs flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#242824] text-white transition-transform duration-150 hover:scale-[1.02] active:scale-[0.98]">
        <svg
          width="18"
          height="18"
          viewBox="0 0 24 24"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          aria-hidden="true"
        >
          <circle cx="12" cy="12" r="8" stroke="currentColor" strokeWidth="2.2" />
          <circle cx="12" cy="12" r="3.2" fill="#52765F" />
          <path d="M12 4V8" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        </svg>
      </div>

      {!collapsed && showWordmark && (
        <span className="font-heading text-lg font-bold tracking-tight text-[#20242A]">Girvii</span>
      )}
    </div>
  );

  if (to) {
    return (
      <Link
        to={to}
        className="focus-visible:ring-app-primary rounded-md focus-visible:outline-none focus-visible:ring-2"
        aria-label="Girvii Workspace"
      >
        {content}
      </Link>
    );
  }

  return content;
}
