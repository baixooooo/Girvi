import * as React from "react";

import { cn } from "../../lib/utils.js";

export interface TabItem {
  id: string;
  label: string;
  icon?: React.ComponentType<{ className?: string }>;
}

export interface TabsProps {
  tabs: TabItem[];
  activeTab: string;
  onTabChange: (id: string) => void;
  className?: string;
  variant?: "pill" | "underline" | "bar";
}

export function Tabs({ tabs, activeTab, onTabChange, className, variant = "pill" }: TabsProps) {
  const handleKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>, currentIndex: number) => {
    let nextIndex = -1;
    if (e.key === "ArrowRight") {
      nextIndex = (currentIndex + 1) % tabs.length;
    } else if (e.key === "ArrowLeft") {
      nextIndex = (currentIndex - 1 + tabs.length) % tabs.length;
    } else if (e.key === "Home") {
      nextIndex = 0;
    } else if (e.key === "End") {
      nextIndex = tabs.length - 1;
    }

    if (nextIndex >= 0) {
      e.preventDefault();
      const nextTab = tabs[nextIndex];
      if (nextTab) {
        onTabChange(nextTab.id);
      }
    }
  };

  return (
    <div
      role="tablist"
      aria-label="Features navigation"
      className={cn(
        "scrollbar-none flex items-center gap-1.5 overflow-x-auto pb-1",
        variant === "pill" && "rounded-xl border border-[#DDE6DC] bg-[#EAF0E8]/70 p-1",
        variant === "bar" && "border-b border-[#E4E4DF]",
        className,
      )}
    >
      {tabs.map((tab, index) => {
        const isActive = tab.id === activeTab;
        const Icon = tab.icon;

        return (
          <button
            key={tab.id}
            role="tab"
            aria-selected={isActive}
            aria-controls={`tabpanel-${tab.id}`}
            id={`tab-${tab.id}`}
            tabIndex={isActive ? 0 : -1}
            onClick={() => onTabChange(tab.id)}
            onKeyDown={(e) => handleKeyDown(e, index)}
            className={cn(
              "flex select-none items-center gap-2 whitespace-nowrap rounded-lg px-3.5 py-2 text-sm font-medium transition-all duration-150",
              "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#242824] focus-visible:ring-offset-1",
              variant === "pill" && [
                isActive
                  ? "bg-[#242824] font-semibold text-[#FFFFFF] shadow-sm"
                  : "text-[#696D68] hover:bg-white/60 hover:text-[#20211F]",
              ],
              variant === "underline" && [
                "rounded-none border-b-2 py-3",
                isActive
                  ? "border-[#242824] font-semibold text-[#20211F]"
                  : "border-transparent text-[#696D68] hover:text-[#20211F]",
              ],
            )}
          >
            {Icon && <Icon className={cn("h-4 w-4", isActive ? "text-white" : "text-[#696D68]")} />}
            <span>{tab.label}</span>
          </button>
        );
      })}
    </div>
  );
}
