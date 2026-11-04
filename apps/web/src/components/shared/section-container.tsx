import * as React from "react";

import { cn } from "../../lib/utils.js";

export interface SectionContainerProps extends React.HTMLAttributes<HTMLElement> {
  as?: "section" | "div" | "footer" | "header";
  wide?: boolean;
}

export function SectionContainer({
  as: Component = "section",
  wide = false,
  className,
  children,
  ...props
}: SectionContainerProps) {
  return (
    <Component
      className={cn(
        "relative mx-auto w-full px-4 sm:px-6 lg:px-8",
        wide ? "max-w-[1360px]" : "max-w-[1240px]",
        className,
      )}
      {...props}
    >
      {children}
    </Component>
  );
}
