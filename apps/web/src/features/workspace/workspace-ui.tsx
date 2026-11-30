import { CircleAlert, type LucideIcon } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { type ReactNode, useEffect, useId, useRef, useState } from "react";

import { Button } from "../../components/ui/button.js";
import { cn } from "../../lib/utils.js";

export const panel = "min-w-0 rounded-xl border border-border bg-surface shadow-subtle";
export const field =
  "h-[46px] w-full rounded-lg border border-input bg-surface px-3.5 text-[15px] text-foreground placeholder:text-[#98A2B3] transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/25 focus-visible:border-ring";
export const iconButton =
  "inline-flex size-[42px] shrink-0 items-center justify-center rounded-lg text-muted-foreground transition-all duration-150 hover:bg-muted/70 hover:text-foreground active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";
export const menuRow =
  "flex min-h-[42px] w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-[14px] transition-colors duration-150 hover:bg-muted/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring";
export const easing = [0.22, 1, 0.36, 1] as const;
export const shopTimeZone = "Asia/Kolkata";

export const dayLabel = new Intl.DateTimeFormat("en-IN", {
  timeZone: shopTimeZone,
  day: "numeric",
  month: "short",
  year: "numeric",
});
const wholeRupees = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0,
});
const fractionalRupees = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export function formatINR(amount: number) {
  return (Number.isInteger(amount) ? wholeRupees : fractionalRupees).format(amount);
}

export function StatusBadge({ status, className }: { status: string; className?: string }) {
  const s = status.toLowerCase();
  const isSuccess = ["active", "approved", "completed", "paid"].includes(s);
  const isWarning = ["pending", "draft", "in_review", "expiring"].includes(s);
  const isDestructive = ["overdue", "rejected", "suspended", "defaulted"].includes(s);
  const isSettled = ["settled"].includes(s);
  const isClosed = ["closed", "released"].includes(s);
  const isAccent = ["verified"].includes(s);

  return (
    <span
      className={cn(
        "inline-flex items-center rounded-md px-2.5 py-0.5 text-xs font-semibold capitalize tabular-nums tracking-wide",
        isSuccess &&
          "border border-emerald-500/20 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400",
        isWarning &&
          "border border-amber-500/20 bg-amber-500/10 text-amber-700 dark:text-amber-400",
        isDestructive && "border border-red-500/20 bg-red-500/10 text-red-700 dark:text-red-400",
        isSettled &&
          "border border-blue-500/20 bg-blue-500/10 font-bold text-blue-700 dark:text-blue-400",
        isClosed && "border border-slate-500/20 bg-slate-500/10 text-slate-700 dark:text-slate-300",
        isAccent && "bg-accent text-accent-foreground",
        !isSuccess &&
          !isWarning &&
          !isDestructive &&
          !isSettled &&
          !isClosed &&
          !isAccent &&
          "bg-muted text-muted-foreground",
        className,
      )}
    >
      {status}
    </span>
  );
}

export function PageHeader({
  title,
  description,
  action,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4 pb-1">
      <div className="min-w-0">
        <h1 className="text-foreground text-[28px] font-bold leading-tight tracking-tight sm:text-[30px]">
          {title}
        </h1>
        {description && (
          <p className="text-muted-foreground mt-1.5 text-sm leading-normal">{description}</p>
        )}
      </div>
      {action && <div className="flex flex-wrap items-center gap-2.5">{action}</div>}
    </div>
  );
}

export function WorkspaceState({
  title,
  description,
  icon: Icon = CircleAlert,
  action,
}: {
  title: string;
  description?: string;
  icon?: LucideIcon;
  action?: ReactNode;
}) {
  return (
    <div className="flex min-w-0 flex-col items-center justify-center px-5 py-9 text-center">
      <div className="bg-muted/60 text-muted-foreground mb-3.5 grid size-11 place-items-center rounded-full">
        <Icon size={20} strokeWidth={1.75} aria-hidden="true" />
      </div>
      <p className="text-foreground text-[15px] font-semibold">{title}</p>
      {description && (
        <p className="text-muted-foreground mt-1 max-w-sm text-sm leading-relaxed">{description}</p>
      )}
      {action && <div className="mt-4 flex flex-wrap justify-center gap-2.5">{action}</div>}
    </div>
  );
}

export function LoadingState({ label = "Loading workspace" }: { label?: string }) {
  return (
    <div className="space-y-6 motion-safe:animate-pulse" role="status">
      <span className="sr-only">{label}</span>
      <div className="bg-muted h-9 w-44 rounded-lg" />
      <div className="grid grid-cols-2 gap-3.5 sm:gap-4 xl:grid-cols-4">
        {[0, 1, 2, 3].map((index) => (
          <div key={index} className={cn(panel, "space-y-3.5 p-5")}>
            <div className="bg-muted h-4 w-3/5 rounded" />
            <div className="bg-muted h-8 w-4/5 rounded" />
            <div className="bg-muted/70 h-3 w-2/5 rounded" />
          </div>
        ))}
      </div>
      <div className={cn(panel, "space-y-4 p-5 sm:p-6")}>
        <div className="bg-muted h-5 w-1/4 rounded" />
        {[0, 1, 2, 3].map((index) => (
          <div key={index} className="bg-muted/70 h-10 rounded-lg" />
        ))}
      </div>
    </div>
  );
}

export function Retry({ run }: { run: () => void }) {
  return (
    <Button type="button" variant="outline" className="bg-surface h-[44px]" onClick={run}>
      Try again
    </Button>
  );
}

export function DataTable({
  title,
  columns,
  children,
  minWidth = "min-w-[34rem]",
}: {
  title: string;
  columns: { label: string; numeric?: boolean }[];
  children: ReactNode;
  minWidth?: string;
}) {
  return (
    <div className="overflow-x-auto" role="region" aria-label={title} tabIndex={0}>
      <table className={cn("w-full text-left text-sm", minWidth)}>
        <thead className="border-border text-muted-foreground border-y bg-[#FAFAFA] text-xs font-semibold uppercase tracking-wider">
          <tr>
            {columns.map(({ label, numeric }) => (
              <th
                key={label}
                scope="col"
                className={cn("px-4 py-3 sm:px-5", numeric && "text-right")}
              >
                {label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-border divide-y [&_td]:px-4 [&_td]:py-3.5 [&_td]:sm:px-5 [&_tr:hover]:bg-[#F7F8FA] [&_tr]:transition-colors [&_tr]:duration-150">
          {children}
        </tbody>
      </table>
    </div>
  );
}

export function WorkspaceDialog({
  title,
  onClose,
  children,
  drawer = false,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
  drawer?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  const reduced = useReducedMotion();
  useEffect(() => {
    const element = ref.current;
    const previousFocus = document.activeElement;
    element?.showModal();
    return () => {
      element?.close();
      if (previousFocus instanceof HTMLElement && previousFocus.isConnected) previousFocus.focus();
    };
  }, []);
  return (
    <dialog
      ref={ref}
      aria-labelledby={id}
      className={cn(
        "text-foreground backdrop:bg-primary/30 overflow-visible border-0 bg-transparent p-0 backdrop:backdrop-blur-none",
        drawer
          ? "inset-y-0 left-0 right-auto m-0 h-dvh max-h-none w-[min(18rem,calc(100vw-2.5rem))] lg:hidden"
          : "inset-x-0 top-[12vh] m-0 mx-auto w-[min(35rem,calc(100vw-2rem))]",
      )}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <h2 className="sr-only" id={id}>
        {title}
      </h2>
      <motion.div
        initial={{
          opacity: reduced ? 1 : 0,
          scale: !drawer && !reduced ? 0.98 : 1,
          x: drawer && !reduced ? -12 : 0,
          y: !drawer && !reduced ? -4 : 0,
        }}
        animate={{ opacity: 1, scale: 1, x: 0, y: 0 }}
        transition={{ duration: reduced ? 0 : 0.22, ease: easing }}
        className={drawer ? "h-full" : "border-border bg-surface shadow-dropdown rounded-xl border"}
      >
        {children}
      </motion.div>
    </dialog>
  );
}

export function Popover({
  label,
  trigger,
  className,
  placement,
  children,
}: {
  label: string;
  trigger: ReactNode;
  className: string;
  placement: string;
  children: (close: () => void) => ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const id = useId();
  const reduced = useReducedMotion();
  const close = () => {
    setOpen(false);
    triggerRef.current?.focus();
  };

  useEffect(() => {
    if (!open) return;
    const dismiss = (event: Event) => {
      if (event.target instanceof Node && !root.current?.contains(event.target)) setOpen(false);
    };
    window.addEventListener("pointerdown", dismiss);
    window.addEventListener("focusin", dismiss);
    return () => {
      window.removeEventListener("pointerdown", dismiss);
      window.removeEventListener("focusin", dismiss);
    };
  }, [open]);

  return (
    <div
      ref={root}
      className="relative min-w-0"
      onKeyDown={(event) => {
        if (open && event.key === "Escape") {
          event.preventDefault();
          event.stopPropagation();
          close();
        }
      }}
    >
      <button
        ref={triggerRef}
        type="button"
        aria-label={label}
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        className={className}
        onClick={() => setOpen(!open)}
      >
        {trigger}
      </button>
      <AnimatePresence>
        {open && (
          <motion.div
            id={id}
            className={cn(
              "border-border bg-surface text-foreground shadow-dropdown absolute top-full z-40 mt-1.5 rounded-xl border p-1.5",
              placement,
            )}
            initial={reduced ? false : { opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: reduced ? 0 : -4, pointerEvents: "none" }}
            transition={{ duration: reduced ? 0 : 0.18, ease: easing }}
          >
            {children(close)}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
