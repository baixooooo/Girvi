import type { LucideIcon } from "lucide-react";
import * as React from "react";

import { cn } from "../../lib/utils.js";
import { Button } from "../ui/button.js";

interface EmptyStateProps {
  icon?: LucideIcon;
  title: string;
  description?: string;
  action?: {
    label: string;
    onClick: () => void;
  };
  className?: string;
}

export function EmptyState({ icon: Icon, title, description, action, className }: EmptyStateProps) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center rounded-xl border border-[#E4E7EC] bg-white px-6 py-10 text-center",
        className,
      )}
    >
      {Icon && (
        <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-full border border-[#E4E7EC] bg-[#F7F8FA] text-[#667085]">
          <Icon className="h-5 w-5" />
        </div>
      )}
      <h3 className="text-sm font-semibold text-[#20242A]">{title}</h3>
      {description && (
        <p className="mt-1 max-w-sm text-xs leading-relaxed text-[#667085]">{description}</p>
      )}
      {action && (
        <Button
          type="button"
          onClick={action.onClick}
          size="sm"
          className="mt-4 bg-[#242824] text-xs font-medium text-white hover:bg-[#1B1E1B]"
        >
          {action.label}
        </Button>
      )}
    </div>
  );
}
