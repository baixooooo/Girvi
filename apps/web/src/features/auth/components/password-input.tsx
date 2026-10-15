import { Eye, EyeOff } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import * as React from "react";

export interface PasswordInputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  shake?: boolean;
}

const MOTION_EASE = [0.22, 1, 0.36, 1] as const;

export const PasswordInput = React.forwardRef<HTMLInputElement, PasswordInputProps>(
  ({ className = "", label, error, shake = false, id, disabled, ...props }, ref) => {
    const [showPassword, setShowPassword] = React.useState(false);
    const generatedId = React.useId();
    const inputId = id || generatedId;
    const errorId = `${inputId}-error`;
    const shouldReduceMotion = useReducedMotion();

    const shakeVariants = {
      idle: { x: 0 },
      shake: {
        x: shouldReduceMotion ? 0 : [0, -5, 5, -3, 3, 0],
        transition: { duration: 0.28, ease: MOTION_EASE },
      },
    };

    return (
      <div className="w-full space-y-2">
        {label && (
          <label htmlFor={inputId} className="block text-sm font-medium text-[#20211F]">
            {label}
          </label>
        )}
        <motion.div
          variants={shakeVariants}
          animate={shake ? "shake" : "idle"}
          className="relative"
        >
          <input
            {...props}
            ref={ref}
            id={inputId}
            type={showPassword ? "text" : "password"}
            disabled={disabled}
            aria-invalid={Boolean(error)}
            aria-describedby={error ? errorId : undefined}
            className={`h-[52px] w-full rounded-[10px] border border-[#E4E4DF] bg-white px-4 pr-12 text-base text-[#20211F] transition-colors duration-150 placeholder:text-[#696D68]/60 focus:border-[#20211F] focus:outline-none focus:ring-1 focus:ring-[#20211F] disabled:cursor-not-allowed disabled:bg-[#FAF9F6] disabled:text-[#696D68] ${
              error ? "border-[#A52B2B] focus:border-[#A52B2B] focus:ring-[#A52B2B]" : ""
            } ${className}`}
          />
          <button
            type="button"
            onClick={() => setShowPassword((prev) => !prev)}
            disabled={disabled}
            aria-label={showPassword ? "Hide password" : "Show password"}
            aria-pressed={showPassword}
            className="absolute right-3.5 top-1/2 -translate-y-1/2 rounded-md p-1.5 text-[#696D68] transition-colors hover:text-[#20211F] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#20211F] disabled:cursor-not-allowed disabled:opacity-40"
          >
            <span className="relative flex h-4 w-4 items-center justify-center">
              <EyeOff
                className={`h-4 w-4 transition-opacity duration-150 ${
                  showPassword ? "opacity-100" : "opacity-0"
                }`}
              />
              <Eye
                className={`absolute inset-0 h-4 w-4 transition-opacity duration-150 ${
                  showPassword ? "opacity-0" : "opacity-100"
                }`}
              />
            </span>
          </button>
        </motion.div>
        <AnimatePresence>
          {error && (
            <motion.p
              id={errorId}
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.16, ease: MOTION_EASE }}
              className="text-[13px] text-[#A52B2B]"
              role="alert"
            >
              {error}
            </motion.p>
          )}
        </AnimatePresence>
      </div>
    );
  },
);

PasswordInput.displayName = "PasswordInput";
