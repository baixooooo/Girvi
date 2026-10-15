import { AlertCircle, CheckCircle2, Info } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";

export interface AuthAlertProps {
  type?: "error" | "success" | "info";
  title?: string;
  message: string;
  className?: string;
}

export function AuthAlert({ type = "error", title, message, className = "" }: AuthAlertProps) {
  const shouldReduceMotion = useReducedMotion();

  const styles = {
    error: {
      container: "bg-[#FDF2F2] border-[#F8D7DA] text-[#A52B2B]",
      icon: <AlertCircle className="h-5 w-5 shrink-0 text-[#A52B2B]" aria-hidden="true" />,
    },
    success: {
      container: "bg-[#EAF0E8] border-[#D4E2D1] text-[#365D49]",
      icon: <CheckCircle2 className="h-5 w-5 shrink-0 text-[#365D49]" aria-hidden="true" />,
    },
    info: {
      container: "bg-[#F4F4F1] border-[#E4E4DF] text-[#20211F]",
      icon: <Info className="h-5 w-5 shrink-0 text-[#696D68]" aria-hidden="true" />,
    },
  }[type];

  return (
    <motion.div
      role={type === "error" ? "alert" : "status"}
      initial={{ opacity: 0, y: shouldReduceMotion ? 0 : -4 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
      className={`flex items-start gap-3 rounded-[10px] border p-4 text-sm leading-relaxed ${styles.container} ${className}`}
    >
      {styles.icon}
      <div className="flex-1 space-y-0.5">
        {title && <p className="font-semibold">{title}</p>}
        <p>{message}</p>
      </div>
    </motion.div>
  );
}
