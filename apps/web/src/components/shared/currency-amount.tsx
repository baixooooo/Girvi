import * as React from "react";

import { cn } from "../../lib/utils.js";

export interface CurrencyAmountProps extends React.HTMLAttributes<HTMLSpanElement> {
  amount: number;
  showDecimals?: boolean;
  prefix?: string;
}

export function CurrencyAmount({
  amount,
  showDecimals = false,
  prefix = "₹",
  className,
  ...props
}: CurrencyAmountProps) {
  const formatted = new Intl.NumberFormat("en-IN", {
    maximumFractionDigits: showDecimals ? 2 : 0,
    minimumFractionDigits: showDecimals ? 2 : 0,
  }).format(amount);

  return (
    <span className={cn("font-mono tabular-nums tracking-tight", className)} {...props}>
      {prefix}
      {formatted}
    </span>
  );
}
