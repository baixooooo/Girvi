import * as React from "react";

import { cn } from "../../lib/utils.js";

export type StatusVariant =
  "active" | "settled" | "overdue" | "pending" | "approved" | "rejected" | "info" | "neutral";

interface StatusBadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: StatusVariant;
  dot?: boolean;
  children: React.ReactNode;
}

const VARIANT_STYLES: Record<StatusVariant, { badge: string; dot: string }> = {
  active: {
    badge: "bg-[#EDF3EE] text-[#365D49] border-[#D4E2D7]",
    dot: "bg-[#15803D]",
  },
  settled: {
    badge: "bg-[#F0F4F8] text-[#334E68] border-[#D9E2EC]",
    dot: "bg-[#2563EB]",
  },
  overdue: {
    badge: "bg-[#FDF2F2] text-[#9B1C1C] border-[#F8D7DA]",
    dot: "bg-[#DC2626]",
  },
  pending: {
    badge: "bg-[#FEF9EE] text-[#8F4B0E] border-[#FBEAC4]",
    dot: "bg-[#D97706]",
  },
  approved: {
    badge: "bg-[#EDF3EE] text-[#365D49] border-[#D4E2D7]",
    dot: "bg-[#15803D]",
  },
  rejected: {
    badge: "bg-[#FDF2F2] text-[#9B1C1C] border-[#F8D7DA]",
    dot: "bg-[#DC2626]",
  },
  info: {
    badge: "bg-[#EFF6FF] text-[#1D4ED8] border-[#DBEAFE]",
    dot: "bg-[#2563EB]",
  },
  neutral: {
    badge: "bg-[#F7F8FA] text-[#667085] border-[#E4E7EC]",
    dot: "bg-[#98A2B3]",
  },
};

export function StatusBadge({
  variant = "neutral",
  dot = true,
  children,
  className,
  ...props
}: StatusBadgeProps) {
  const styles = VARIANT_STYLES[variant] || VARIANT_STYLES.neutral;

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium tracking-tight",
        styles.badge,
        className,
      )}
      {...props}
    >
      {dot && (
        <span className={cn("h-1.5 w-1.5 shrink-0 rounded-full", styles.dot)} aria-hidden="true" />
      )}
      <span>{children}</span>
    </span>
  );
}
