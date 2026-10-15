import { animate, useInView, useReducedMotion } from "motion/react";
import * as React from "react";

import { cn } from "../../lib/utils.js";

export interface AnimatedNumberProps extends React.HTMLAttributes<HTMLSpanElement> {
  value: number;
  duration?: number;
  delay?: number;
  prefix?: string;
  suffix?: string;
  formatOptions?: Intl.NumberFormatOptions;
  locale?: string;
}

export function AnimatedNumber({
  value,
  duration = 0.7,
  delay = 0,
  prefix = "",
  suffix = "",
  formatOptions,
  locale = "en-IN",
  className,
  ...props
}: AnimatedNumberProps) {
  const ref = React.useRef<HTMLSpanElement>(null);
  const isInView = useInView(ref, { once: true, margin: "-20px" });
  const shouldReduceMotion = useReducedMotion();

  // Internal displayed numeric state
  const [displayValue, setDisplayValue] = React.useState<number>(shouldReduceMotion ? value : 0);

  const prevValueRef = React.useRef<number>(shouldReduceMotion ? value : 0);
  const hasAnimatedInitialRef = React.useRef<boolean>(false);

  React.useEffect(() => {
    if (shouldReduceMotion) {
      setDisplayValue(value);
      prevValueRef.current = value;
      return;
    }

    if (!isInView) {
      return;
    }

    const startVal = hasAnimatedInitialRef.current ? prevValueRef.current : 0;
    hasAnimatedInitialRef.current = true;

    // If start matches target, ensure exact match
    if (startVal === value) {
      setDisplayValue(value);
      return;
    }

    const controls = animate(startVal, value, {
      duration,
      delay: hasAnimatedInitialRef.current && startVal !== 0 ? 0 : delay,
      ease: [0.16, 1, 0.3, 1], // Smooth decelerating curve
      onUpdate: (latest) => {
        setDisplayValue(latest);
      },
      onComplete: () => {
        setDisplayValue(value); // Guarantee exact terminal equality
        prevValueRef.current = value;
      },
    });

    return () => {
      controls.stop();
    };
  }, [value, isInView, duration, delay, shouldReduceMotion]);

  // Formatter for display
  const formatter = React.useMemo(() => {
    return new Intl.NumberFormat(locale, {
      maximumFractionDigits: 0,
      minimumFractionDigits: 0,
      ...formatOptions,
    });
  }, [locale, formatOptions]);

  const formattedDisplay = formatter.format(Math.round(displayValue));
  const formattedTarget = formatter.format(value);

  return (
    <span
      ref={ref}
      className={cn("font-mono tabular-nums tracking-tight", className)}
      aria-label={`${prefix}${formattedTarget}${suffix}`}
      {...props}
    >
      <span aria-hidden="true">
        {prefix}
        {formattedDisplay}
        {suffix}
      </span>
    </span>
  );
}
