import { motion, useInView, useReducedMotion } from "motion/react";
import * as React from "react";

export const MOTION_EASE = [0.22, 1, 0.36, 1] as const;

export const FOCUS_RING =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#365D49] focus-visible:ring-offset-2 focus-visible:ring-offset-[#FAF9F6]";

/* 1. Section — unified vertical padding scale (py-20 sm:py-28 lg:py-32) */
export interface SectionProps extends React.HTMLAttributes<HTMLElement> {
  id?: string;
  children: React.ReactNode;
  className?: string;
  innerClassName?: string;
}

export function Section({
  id,
  children,
  className = "",
  innerClassName = "",
  ...rest
}: SectionProps) {
  return (
    <section id={id} className={`py-20 sm:py-28 lg:py-32 ${className}`} {...rest}>
      <div className={`mx-auto w-full max-w-[1200px] px-4 sm:px-6 lg:px-8 ${innerClassName}`}>
        {children}
      </div>
    </section>
  );
}

/* 2. SectionHeading — strict type scale (12 / 14 / 16 / 18 / 24 / 32 / 48 / 64) */
export interface SectionHeadingProps {
  eyebrow?: string;
  title: string;
  description?: string;
  align?: "left" | "center";
  className?: string;
}

export function SectionHeading({
  eyebrow,
  title,
  description,
  align = "left",
  className = "",
}: SectionHeadingProps) {
  const alignCls =
    align === "center" ? "mx-auto text-center items-center" : "items-start text-left";
  return (
    <div className={`flex max-w-[660px] flex-col ${alignCls} ${className}`}>
      {eyebrow && (
        <span className="mb-3 text-[12px] font-semibold uppercase tracking-[0.08em] text-[#365D49]">
          {eyebrow}
        </span>
      )}
      <h2 className="font-heading text-[32px] font-semibold leading-[1.15] tracking-[-0.03em] text-[#20211F] sm:text-[48px]">
        {title}
      </h2>
      {description && (
        <p className="mt-4 text-[16px] leading-[1.65] text-[#696D68] sm:text-[18px]">
          {description}
        </p>
      )}
    </div>
  );
}

/* 3. Reveal — 8px rise + opacity, 60ms stagger support, plays once, respects reduced motion */
export interface RevealProps {
  children: React.ReactNode;
  delay?: number;
  className?: string;
}

export function Reveal({ children, delay = 0, className = "" }: RevealProps) {
  const shouldReduceMotion = useReducedMotion();

  if (shouldReduceMotion) {
    return <div className={className}>{children}</div>;
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-48px" }}
      transition={{ duration: 0.3, delay, ease: MOTION_EASE }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

/* 4. AnimatedNumber — count-up on first view + tick animation on value change, tabular-nums */
export interface AnimatedNumberProps {
  value: number;
  format?: (val: number) => string;
  className?: string;
}

export function AnimatedNumber({
  value,
  format = (n) => Math.round(n).toLocaleString("en-IN"),
  className = "",
}: AnimatedNumberProps) {
  const shouldReduceMotion = useReducedMotion();
  const ref = React.useRef<HTMLSpanElement>(null);
  const isInView = useInView(ref, { once: true, margin: "-24px" });
  const [displayValue, setDisplayValue] = React.useState(value);
  const prevValueRef = React.useRef<number>(0);
  const hasAnimatedInitial = React.useRef(false);

  React.useEffect(() => {
    if (shouldReduceMotion) {
      setDisplayValue(value);
      prevValueRef.current = value;
      return;
    }

    if (!isInView && !hasAnimatedInitial.current) {
      return;
    }

    const from = hasAnimatedInitial.current ? prevValueRef.current : 0;
    const to = value;
    hasAnimatedInitial.current = true;
    prevValueRef.current = value;

    if (from === to) {
      setDisplayValue(to);
      return;
    }

    let rafId = 0;
    const duration = 340;
    const startTime = performance.now();

    const step = (now: number) => {
      const elapsed = now - startTime;
      const progress = Math.min(1, elapsed / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplayValue(from + (to - from) * eased);
      if (progress < 1) {
        rafId = requestAnimationFrame(step);
      } else {
        setDisplayValue(to);
      }
    };

    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [value, isInView, shouldReduceMotion]);

  return (
    <span ref={ref} aria-live="polite" className={`tabular-nums ${className}`}>
      {format(displayValue)}
    </span>
  );
}

/* 5. Button — 8px radius, 1px lift, press scale 0.98, arrow nudge 2px */
export interface LandingButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "secondary" | "ghost";
  size?: "sm" | "md";
  children: React.ReactNode;
}

export const Button = React.forwardRef<HTMLButtonElement, LandingButtonProps>(
  ({ variant = "primary", size = "md", className = "", children, ...props }, ref) => {
    const base =
      "group inline-flex items-center justify-center gap-2 rounded-lg font-medium transition-all duration-200 ease-spring active:scale-[0.98] disabled:pointer-events-none disabled:opacity-50 " +
      FOCUS_RING;

    const sizes = {
      sm: "h-9 px-3.5 text-[14px]",
      md: "h-11 px-5 text-[14px]",
    };

    const variants = {
      primary: "bg-[#242824] text-white hover:-translate-y-[1px] hover:bg-[#323832]",
      secondary:
        "border border-[#E4E4DF] bg-white text-[#20211F] hover:-translate-y-[1px] hover:border-[#C9CAC3] hover:bg-[#FAF9F6]",
      ghost: "text-[#20211F] hover:bg-[#EAF0E8]/60 hover:text-[#365D49]",
    };

    return (
      <button
        ref={ref}
        className={`${base} ${sizes[size]} ${variants[variant]} ${className}`}
        {...props}
      >
        {children}
      </button>
    );
  },
);
Button.displayName = "Button";

/* 6. Card — 16px radius (rounded-2xl), border #E4E4DF */
export interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode;
  className?: string;
}

export function Card({ children, className = "", ...rest }: CardProps) {
  return (
    <div className={`rounded-2xl border border-[#E4E4DF] bg-white ${className}`} {...rest}>
      {children}
    </div>
  );
}

/* 7. Chip — 12px minimum text, semantic status tones */
export interface ChipProps {
  tone?: "neutral" | "green" | "amber" | "red";
  children: React.ReactNode;
  className?: string;
}

export function Chip({ tone = "neutral", children, className = "" }: ChipProps) {
  const tones = {
    neutral: "border-[#E4E7EC] bg-[#F7F8FA] text-[#20242A]",
    green: "border-emerald-500/20 bg-emerald-500/10 text-emerald-700",
    amber: "border-amber-500/20 bg-amber-500/10 text-amber-700",
    red: "border-red-500/20 bg-red-500/10 text-red-700",
  };

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-0.5 text-[12px] font-medium leading-[1.4] ${tones[tone]} ${className}`}
    >
      {children}
    </span>
  );
}

/* 8. Tooltip — floating soft shadow token only */
export interface TooltipProps {
  content: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}

export function Tooltip({ content, children, className = "" }: TooltipProps) {
  const [open, setOpen] = React.useState(false);

  return (
    <div
      className={`relative inline-flex ${className}`}
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
      onFocus={() => setOpen(true)}
      onBlur={() => setOpen(false)}
    >
      {children}
      {open && (
        <div
          role="tooltip"
          style={{ boxShadow: "var(--girvii-shadow-float)" }}
          className="pointer-events-none absolute bottom-full left-1/2 z-30 mb-2 -translate-x-1/2 whitespace-nowrap rounded-lg border border-[#E4E4DF] bg-white px-3 py-2 text-[12px] text-[#20211F]"
        >
          {content}
        </div>
      )}
    </div>
  );
}
