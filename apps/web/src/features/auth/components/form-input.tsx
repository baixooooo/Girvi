import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import * as React from "react";

export interface FormInputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  shake?: boolean;
}

const MOTION_EASE = [0.22, 1, 0.36, 1] as const;

export const FormInput = React.forwardRef<HTMLInputElement, FormInputProps>(
  ({ className = "", label, error, shake = false, id, disabled, ...props }, ref) => {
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
        <motion.div variants={shakeVariants} animate={shake ? "shake" : "idle"}>
          <input
            {...props}
            ref={ref}
            id={inputId}
            disabled={disabled}
            aria-invalid={Boolean(error)}
            aria-describedby={error ? errorId : undefined}
            className={`h-[52px] w-full rounded-[10px] border border-[#E4E4DF] bg-white px-4 text-base text-[#20211F] transition-colors duration-150 placeholder:text-[#696D68]/60 focus:border-[#20211F] focus:outline-none focus:ring-1 focus:ring-[#20211F] disabled:cursor-not-allowed disabled:bg-[#FAF9F6] disabled:text-[#696D68] ${
              error ? "border-[#A52B2B] focus:border-[#A52B2B] focus:ring-[#A52B2B]" : ""
            } ${className}`}
          />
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

FormInput.displayName = "FormInput";
