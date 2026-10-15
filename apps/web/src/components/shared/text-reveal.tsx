import { motion, useReducedMotion } from "motion/react";
import * as React from "react";

import { cn } from "../../lib/utils.js";

export interface TextRevealProps {
  lines: string[];
  className?: string;
  lineClassName?: string;
  duration?: number;
  staggerDelay?: number;
  delay?: number;
  yOffset?: number;
  as?: "h1" | "h2" | "h3" | "h4" | "p" | "div";
}

export function TextReveal({
  lines,
  className,
  lineClassName,
  duration = 0.55,
  staggerDelay = 0.08,
  delay = 0,
  yOffset = 10,
  as: Component = "div",
}: TextRevealProps) {
  const shouldReduceMotion = useReducedMotion();

  if (shouldReduceMotion) {
    return (
      <Component className={className}>
        {lines.map((line, index) => (
          <React.Fragment key={index}>
            {line}
            {index < lines.length - 1 && " "}
          </React.Fragment>
        ))}
      </Component>
    );
  }

  return (
    <Component className={cn(className)}>
      {lines.map((line, index) => (
        <span key={index} className="inline-block overflow-hidden">
          <motion.span
            initial={{ opacity: 0, y: yOffset }}
            animate={{ opacity: 1, y: 0 }}
            transition={{
              duration,
              delay: delay + index * staggerDelay,
              ease: [0.16, 1, 0.3, 1],
            }}
            className={cn("inline-block", lineClassName)}
          >
            {line}
          </motion.span>
          {index < lines.length - 1 && <span className="inline-block">&nbsp;</span>}
        </span>
      ))}
    </Component>
  );
}
