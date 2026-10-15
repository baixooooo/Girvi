import type { HTMLMotionProps } from "motion/react";
import { motion } from "motion/react";

export interface AuthButtonProps extends HTMLMotionProps<"button"> {
  isLoading?: boolean;
  loadingText?: string;
  variant?: "primary" | "secondary";
}

const MOTION_EASE = [0.22, 1, 0.36, 1] as const;

export function AuthButton({
  children,
  isLoading = false,
  loadingText,
  disabled = false,
  variant = "primary",
  className = "",
  type = "submit",
  ...props
}: AuthButtonProps) {
  const isInteractive = !disabled && !isLoading;

  const baseStyles =
    "flex h-[52px] w-full items-center justify-center rounded-[10px] px-5 text-[15px] sm:text-base font-semibold transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#20211F] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60";

  const variantStyles = {
    primary: "bg-[#242824] text-white hover:bg-[#1B1E1B]",
    secondary: "border border-[#E4E4DF] bg-white text-[#20211F] hover:bg-[#FAF9F6]",
  }[variant];

  return (
    <motion.button
      type={type}
      whileTap={isInteractive ? { scale: 0.98 } : undefined}
      transition={{ duration: 0.15, ease: MOTION_EASE }}
      disabled={!isInteractive}
      className={`${baseStyles} ${variantStyles} ${className}`}
      {...props}
    >
      {isLoading ? (
        <div className="flex items-center gap-2.5">
          <div
            className={`h-4 w-4 animate-spin rounded-full border-2 border-t-transparent ${
              variant === "primary" ? "border-white" : "border-[#20211F]"
            }`}
          />
          <span>{loadingText || "Please wait..."}</span>
        </div>
      ) : (
        children
      )}
    </motion.button>
  );
}
