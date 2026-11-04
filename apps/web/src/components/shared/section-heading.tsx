import { cn } from "../../lib/utils.js";

export interface SectionHeadingProps {
  eyebrow?: string;
  title: string;
  description?: string;
  align?: "left" | "center";
  className?: string;
  titleAs?: "h1" | "h2" | "h3";
}

export function SectionHeading({
  eyebrow,
  title,
  description,
  align = "center",
  className,
  titleAs: TitleTag = "h2",
}: SectionHeadingProps) {
  return (
    <div
      className={cn(
        "flex flex-col space-y-2.5",
        align === "center" ? "mx-auto items-center text-center" : "items-start text-left",
        "mb-10 max-w-3xl sm:mb-14",
        className,
      )}
    >
      {eyebrow && (
        <span className="text-xs font-semibold uppercase tracking-wider text-[#52765F]">
          {eyebrow}
        </span>
      )}
      <TitleTag className="font-heading text-2xl font-bold leading-[1.18] tracking-tight text-[#20211F] sm:text-3xl lg:text-4xl">
        {title}
      </TitleTag>
      {description && (
        <p className="max-w-2xl text-base leading-relaxed text-[#696D68] sm:text-lg">
          {description}
        </p>
      )}
    </div>
  );
}
