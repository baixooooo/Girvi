import { motion, useReducedMotion } from "motion/react";
import * as React from "react";
import { Link } from "react-router-dom";

export interface AuthLayoutProps {
  children: React.ReactNode;
  heading: string;
  supportingText?: string;
  emailSubtext?: string;
}

const MOTION_EASE = [0.22, 1, 0.36, 1] as const;

export function AuthLayout({ children, heading, supportingText, emailSubtext }: AuthLayoutProps) {
  const shouldReduceMotion = useReducedMotion();

  const containerVariants = {
    hidden: { opacity: 0, y: shouldReduceMotion ? 0 : 10 },
    visible: {
      opacity: 1,
      y: 0,
      transition: {
        duration: 0.38,
        ease: MOTION_EASE,
        staggerChildren: shouldReduceMotion ? 0 : 0.06,
      },
    },
  };

  const itemVariants = {
    hidden: { opacity: 0, y: shouldReduceMotion ? 0 : 6 },
    visible: {
      opacity: 1,
      y: 0,
      transition: { duration: 0.32, ease: MOTION_EASE },
    },
  };

  return (
    <div className="flex min-h-dvh flex-col items-center justify-center bg-[#FAF9F6] px-6 py-10 sm:px-8 sm:py-14">
      <motion.div
        variants={containerVariants}
        initial="hidden"
        animate="visible"
        className="flex w-full max-w-[460px] flex-1 flex-col justify-center"
      >
        {/* Brand Header */}
        <motion.div variants={itemVariants} className="flex justify-center pb-7 sm:pb-8">
          <Link
            to="/"
            className="inline-flex items-center gap-3 rounded-lg transition-opacity hover:opacity-85 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#242824]"
            aria-label="Girvii Home"
          >
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#242824] text-white shadow-sm">
              <svg
                width="22"
                height="22"
                viewBox="0 0 24 24"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
                aria-hidden="true"
              >
                <circle cx="12" cy="12" r="8" stroke="currentColor" strokeWidth="2.2" />
                <circle cx="12" cy="12" r="3.2" fill="#52765F" />
                <path d="M12 4V8" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
              </svg>
            </div>
            <span className="font-heading text-2xl font-bold tracking-tight text-[#20211F]">
              Girvii
            </span>
          </Link>
        </motion.div>

        {/* Section Heading & Supporting Text */}
        <motion.div variants={itemVariants} className="space-y-2.5 pb-7 text-center sm:pb-8">
          <h1 className="font-heading text-[30px] font-semibold leading-[1.15] tracking-tight text-[#20211F] sm:text-[36px]">
            {heading}
          </h1>
          {supportingText && (
            <p className="text-[15px] leading-relaxed text-[#696D68] sm:text-base">
              {supportingText}
            </p>
          )}
          {emailSubtext && (
            <p className="text-[15px] font-medium text-[#20211F] sm:text-base">{emailSubtext}</p>
          )}
        </motion.div>

        {/* Form Container */}
        <motion.div variants={itemVariants} className="w-full">
          {children}
        </motion.div>

        {/* Footer Legal & Copyright */}
        <motion.div
          variants={itemVariants}
          className="pt-8 text-center text-[13px] text-[#696D68] sm:pt-10"
        >
          <div className="flex items-center justify-center gap-4 pb-2.5">
            <Link to="/privacy" className="transition-colors hover:text-[#20211F]">
              Privacy Policy
            </Link>
            <span className="opacity-40">•</span>
            <Link to="/terms" className="transition-colors hover:text-[#20211F]">
              Terms of Service
            </Link>
          </div>
          <p className="text-[12px] text-[#696D68]/80">
            © {new Date().getFullYear()} Girvii. Built with quiet precision for Indian pawnshops.
          </p>
        </motion.div>
      </motion.div>
    </div>
  );
}
