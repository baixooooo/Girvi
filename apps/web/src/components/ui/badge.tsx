import { cva, type VariantProps } from "class-variance-authority";
import * as React from "react";

import { cn } from "../../lib/utils.js";

export const badgeVariants = cva(
  "inline-flex items-center rounded-md border px-2.5 py-0.5 text-xs font-semibold tracking-wide transition-colors focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 tabular-nums",
  {
    variants: {
      variant: {
        default: "border-transparent bg-primary text-primary-foreground shadow-sm",
        secondary: "border-transparent bg-muted text-muted-foreground",
        destructive: "border-transparent bg-[#DC2626]/10 text-[#DC2626]",
        outline: "border-border text-foreground bg-surface",
        success: "border-transparent bg-[#15803D]/10 text-[#15803D]",
        warning: "border-transparent bg-[#D97706]/10 text-[#D97706]",
        info: "border-transparent bg-[#2563EB]/10 text-[#2563EB]",
        accent: "border-transparent bg-[#EDF3EE] text-[#365D49]",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  },
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLDivElement>, VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return <div className={cn(badgeVariants({ variant }), className)} {...props} />;
}
