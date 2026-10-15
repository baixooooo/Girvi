import * as React from "react";

import { cn } from "../../lib/utils.js";
import { AnimatedCurrency } from "./animated-currency.js";

export interface CurrencyAmountProps extends React.HTMLAttributes<HTMLSpanElement> {
  amount: number;
  showDecimals?: boolean;
  prefix?: string;
  animate?: boolean;
}

export function CurrencyAmount({
  amount,
  showDecimals = false,
  prefix = "₹",
  animate = false,
  className,
  ...props
}: CurrencyAmountProps) {
  if (animate) {
    return (
      <AnimatedCurrency
        amount={amount}
        showDecimals={showDecimals}
        prefix={prefix}
        className={className}
        {...props}
      />
    );
  }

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
