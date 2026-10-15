import { animate, useInView, useReducedMotion } from "motion/react";
import * as React from "react";

import { cn } from "../../lib/utils.js";

export interface AnimatedCurrencyProps extends React.HTMLAttributes<HTMLSpanElement> {
  amount: number;
  duration?: number;
  delay?: number;
  prefix?: string;
  showDecimals?: boolean;
}

export function AnimatedCurrency({
  amount,
  duration = 0.75,
  delay = 0,
  prefix = "₹",
  showDecimals = false,
  className,
  ...props
}: AnimatedCurrencyProps) {
  const ref = React.useRef<HTMLSpanElement>(null);
  const isInView = useInView(ref, { once: true, margin: "-20px" });
  const shouldReduceMotion = useReducedMotion();

  // Internal displayed numeric state
  const [displayAmount, setDisplayAmount] = React.useState<number>(shouldReduceMotion ? amount : 0);

  const prevAmountRef = React.useRef<number>(shouldReduceMotion ? amount : 0);
  const hasAnimatedInitialRef = React.useRef<boolean>(false);

  React.useEffect(() => {
    if (shouldReduceMotion) {
      setDisplayAmount(amount);
      prevAmountRef.current = amount;
      return;
    }

    if (!isInView) {
      return;
    }

    const startVal = hasAnimatedInitialRef.current ? prevAmountRef.current : 0;
    const isUpdate = hasAnimatedInitialRef.current;
    hasAnimatedInitialRef.current = true;

    // Fast path: if already at target
    if (startVal === amount) {
      setDisplayAmount(amount);
      return;
    }

    const effectiveDuration = isUpdate ? Math.min(duration, 0.5) : duration;
    const effectiveDelay = isUpdate ? 0 : delay;

    const controls = animate(startVal, amount, {
      duration: effectiveDuration,
      delay: effectiveDelay,
      ease: [0.16, 1, 0.3, 1], // Smooth decelerating ease-out curve
      onUpdate: (latest) => {
        setDisplayAmount(latest);
      },
      onComplete: () => {
        setDisplayAmount(amount); // Guarantee exact terminal match
        prevAmountRef.current = amount;
      },
    });

    return () => {
      controls.stop();
    };
  }, [amount, isInView, duration, delay, shouldReduceMotion]);

  const formatter = React.useMemo(() => {
    return new Intl.NumberFormat("en-IN", {
      maximumFractionDigits: showDecimals ? 2 : 0,
      minimumFractionDigits: showDecimals ? 2 : 0,
    });
  }, [showDecimals]);

  const formattedDisplay = formatter.format(
    showDecimals ? Number(displayAmount.toFixed(2)) : Math.round(displayAmount),
  );
  const formattedTarget = formatter.format(amount);

  return (
    <span
      ref={ref}
      className={cn("font-mono tabular-nums tracking-tight", className)}
      aria-label={`${prefix}${formattedTarget}`}
      {...props}
    >
      <span aria-hidden="true">
        {prefix}
        {formattedDisplay}
      </span>
    </span>
  );
}
