import { CheckCircle2 } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import * as React from "react";

export interface OtpInputProps {
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
  error?: string | null;
  shake?: boolean;
  isSuccess?: boolean;
  onComplete?: (code: string) => void;
}

const MOTION_EASE = [0.22, 1, 0.36, 1] as const;

export function OtpInput({
  value,
  onChange,
  disabled = false,
  error,
  shake = false,
  isSuccess = false,
  onComplete,
}: OtpInputProps) {
  const inputRefs = React.useRef<(HTMLInputElement | null)[]>([]);
  const shouldReduceMotion = useReducedMotion();

  // Split current value into 6 characters
  const digits = Array.from({ length: 6 }, (_, i) => value[i] || "");

  const shakeVariants = {
    idle: { x: 0 },
    shake: {
      x: shouldReduceMotion ? 0 : [0, -5, 5, -3, 3, 0],
      transition: { duration: 0.28, ease: MOTION_EASE },
    },
  };

  const handleKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Backspace") {
      e.preventDefault();
      const newDigits = [...digits];
      if (digits[index]) {
        newDigits[index] = "";
        const nextValue = newDigits.join("");
        onChange(nextValue);
      } else if (index > 0) {
        newDigits[index - 1] = "";
        const nextValue = newDigits.join("");
        onChange(nextValue);
        inputRefs.current[index - 1]?.focus();
      }
    } else if (e.key === "ArrowLeft" && index > 0) {
      e.preventDefault();
      inputRefs.current[index - 1]?.focus();
    } else if (e.key === "ArrowRight" && index < 5) {
      e.preventDefault();
      inputRefs.current[index + 1]?.focus();
    }
  };

  const handleChange = (index: number, e: React.ChangeEvent<HTMLInputElement>) => {
    const rawVal = e.target.value;
    const cleanNumbers = rawVal.replace(/\D/g, "");

    if (!cleanNumbers) {
      const newDigits = [...digits];
      newDigits[index] = "";
      onChange(newDigits.join(""));
      return;
    }

    // Handled pasted or multi-character input
    if (cleanNumbers.length > 1) {
      const pasteDigits = cleanNumbers.slice(0, 6);
      onChange(pasteDigits);
      const nextIndex = Math.min(pasteDigits.length, 5);
      inputRefs.current[nextIndex]?.focus();
      if (pasteDigits.length === 6 && onComplete) {
        onComplete(pasteDigits);
      }
      return;
    }

    // Single digit entry
    const newDigits = [...digits];
    newDigits[index] = cleanNumbers;
    const nextValue = newDigits.join("");
    onChange(nextValue);

    if (index < 5) {
      inputRefs.current[index + 1]?.focus();
    }

    if (nextValue.length === 6 && onComplete) {
      onComplete(nextValue);
    }
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    e.preventDefault();
    const pasteData = e.clipboardData.getData("text").replace(/\D/g, "");
    if (!pasteData) return;

    const sixDigits = pasteData.slice(0, 6);
    onChange(sixDigits);
    const focusIndex = Math.min(sixDigits.length, 5);
    inputRefs.current[focusIndex]?.focus();

    if (sixDigits.length === 6 && onComplete) {
      onComplete(sixDigits);
    }
  };

  return (
    <div className="w-full space-y-2.5">
      <motion.div
        variants={shakeVariants}
        animate={shake ? "shake" : "idle"}
        className="flex items-center justify-between gap-2 sm:gap-2.5"
      >
        {digits.map((digit, i) => {
          const isFilled = Boolean(digit);
          const hasError = Boolean(error);

          return (
            <input
              key={i}
              ref={(el) => {
                inputRefs.current[i] = el;
              }}
              type="text"
              inputMode="numeric"
              pattern="[0-9]*"
              autoComplete={i === 0 ? "one-time-code" : "off"}
              maxLength={6}
              disabled={disabled || isSuccess}
              value={digit}
              onChange={(e) => handleChange(i, e)}
              onKeyDown={(e) => handleKeyDown(i, e)}
              onPaste={handlePaste}
              aria-label={`Digit ${i + 1} of 6`}
              className={`h-[56px] w-12 rounded-[10px] border bg-white text-center font-mono text-[22px] font-medium text-[#20211F] transition-all duration-150 focus:outline-none focus:ring-1 disabled:cursor-not-allowed disabled:bg-[#FAF9F6] sm:w-14 sm:text-2xl ${
                hasError
                  ? "border-[#A52B2B] focus:border-[#A52B2B] focus:ring-[#A52B2B]"
                  : isSuccess
                    ? "border-[#365D49] bg-[#EAF0E8] text-[#365D49]"
                    : isFilled
                      ? "border-[#20211F] focus:border-[#20211F] focus:ring-[#20211F]"
                      : "border-[#E4E4DF] focus:border-[#20211F] focus:ring-[#20211F]"
              }`}
            />
          );
        })}
      </motion.div>

      {/* Success feedback indicator */}
      {isSuccess && (
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.2, ease: MOTION_EASE }}
          className="flex items-center justify-center gap-1.5 text-xs font-medium text-[#365D49]"
        >
          <CheckCircle2 className="h-4 w-4" />
          <span>Code verified</span>
        </motion.div>
      )}

      {/* Inline error */}
      <AnimatePresence>
        {error && (
          <motion.p
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.16, ease: MOTION_EASE }}
            className="text-center text-[13px] text-[#A52B2B]"
            role="alert"
          >
            {error}
          </motion.p>
        )}
      </AnimatePresence>
    </div>
  );
}
