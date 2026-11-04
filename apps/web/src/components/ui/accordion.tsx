import { ChevronDown } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import * as React from "react";

import { cn } from "../../lib/utils.js";

interface AccordionContextType {
  openItems: string[];
  toggleItem: (id: string) => void;
}

const AccordionContext = React.createContext<AccordionContextType | null>(null);

export interface AccordionProps {
  children: React.ReactNode;
  className?: string;
  allowMultiple?: boolean;
  defaultOpen?: string[];
  onValueChange?: (openIds: string[]) => void;
}

export function Accordion({
  children,
  className,
  allowMultiple = false,
  defaultOpen = [],
  onValueChange,
}: AccordionProps) {
  const [openItems, setOpenItems] = React.useState<string[]>(defaultOpen);

  const toggleItem = React.useCallback(
    (id: string) => {
      setOpenItems((prev) => {
        let next: string[];
        if (prev.includes(id)) {
          next = prev.filter((item) => item !== id);
        } else {
          next = allowMultiple ? [...prev, id] : [id];
        }
        onValueChange?.(next);
        return next;
      });
    },
    [allowMultiple, onValueChange],
  );

  return (
    <AccordionContext.Provider value={{ openItems, toggleItem }}>
      <div className={cn("divide-y divide-[#E4E4DF] border-y border-[#E4E4DF]", className)}>
        {children}
      </div>
    </AccordionContext.Provider>
  );
}

export interface AccordionItemProps {
  id: string;
  title: string;
  children: React.ReactNode;
  className?: string;
}

export function AccordionItem({ id, title, children, className }: AccordionItemProps) {
  const context = React.useContext(AccordionContext);
  if (!context) {
    throw new Error("AccordionItem must be used within an Accordion");
  }

  const isOpen = context.openItems.includes(id);
  const shouldReduceMotion = useReducedMotion();

  return (
    <div className={cn("py-2", className)}>
      <h3>
        <button
          type="button"
          aria-expanded={isOpen}
          aria-controls={`accordion-content-${id}`}
          id={`accordion-trigger-${id}`}
          onClick={() => context.toggleItem(id)}
          className="font-heading flex w-full items-center justify-between rounded-sm py-4 text-left text-base font-semibold text-[#20211F] transition-colors hover:text-[#52765F] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#242824] focus-visible:ring-offset-2 sm:text-lg"
        >
          <span>{title}</span>
          <ChevronDown
            className={cn(
              "h-5 w-5 shrink-0 text-[#696D68] transition-transform duration-200",
              isOpen && "rotate-180 text-[#20211F]",
            )}
            aria-hidden="true"
          />
        </button>
      </h3>
      <AnimatePresence initial={false}>
        {isOpen && (
          <motion.div
            id={`accordion-content-${id}`}
            role="region"
            aria-labelledby={`accordion-trigger-${id}`}
            initial={shouldReduceMotion ? false : { height: 0, opacity: 0 }}
            animate={
              shouldReduceMotion ? { height: "auto", opacity: 1 } : { height: "auto", opacity: 1 }
            }
            exit={shouldReduceMotion ? { height: 0, opacity: 0 } : { height: 0, opacity: 0 }}
            transition={{ duration: 0.25, ease: "easeInOut" }}
            className="overflow-hidden"
          >
            <div className="pb-5 pt-1 text-sm leading-relaxed text-[#696D68] sm:text-base">
              {children}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
