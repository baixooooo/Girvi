import { motion, useReducedMotion } from "motion/react";
import * as React from "react";

import type { EditorialAssetConfig } from "../../features/landing/data/images.js";
import { cn } from "../../lib/utils.js";

export interface EditorialImageProps {
  asset: EditorialAssetConfig;
  className?: string;
  imageClassName?: string;
  animate?: boolean;
  delay?: number;
  duration?: number;
  priority?: boolean;
  bordered?: boolean;
}

export function EditorialImage({
  asset,
  className,
  imageClassName,
  animate = true,
  delay = 0,
  duration = 0.5,
  priority = false,
  bordered = true,
}: EditorialImageProps) {
  const [hasError, setHasError] = React.useState(false);
  const shouldReduceMotion = useReducedMotion();

  const isEager = priority || asset.priority === "high";

  // Compute CSS aspect ratio (e.g. "4/3" -> "4 / 3")
  const cssAspectRatio = asset.aspectRatio.replace("/", " / ");

  const imageElement = hasError ? (
    <div
      className={cn(
        "flex h-full w-full flex-col items-center justify-center rounded-xl bg-[#FAF9F6] p-6 text-center text-[#696D68]",
        bordered && "border border-[#E4E4DF]",
      )}
      style={{ aspectRatio: cssAspectRatio }}
    >
      <div className="mb-2 flex h-10 w-10 items-center justify-center rounded-full bg-[#EAF0E8] font-mono text-xs font-bold text-[#52765F]">
        G
      </div>
      <div className="font-heading text-sm font-semibold text-[#20211F]">{asset.alt}</div>
      <div className="mt-1 font-mono text-[11px] text-[#696D68]">
        {asset.width} × {asset.height} px
      </div>
    </div>
  ) : (
    <div
      className={cn(
        "relative overflow-hidden rounded-xl bg-[#FAF9F6]",
        bordered && "shadow-subtle border border-[#E4E4DF]",
        className,
      )}
      style={{ aspectRatio: cssAspectRatio }}
    >
      <img
        src={asset.src}
        alt={asset.alt}
        width={asset.width}
        height={asset.height}
        loading={isEager ? "eager" : "lazy"}
        decoding={isEager ? "sync" : "async"}
        onError={() => setHasError(true)}
        className={cn(
          "h-full w-full transition-opacity duration-300",
          asset.objectFit === "cover" ? "object-cover" : "object-contain",
          imageClassName,
        )}
        style={{
          objectPosition: asset.objectPosition || "center",
        }}
      />
    </div>
  );

  if (!animate || shouldReduceMotion) {
    return <div className={cn("w-full", className)}>{imageElement}</div>;
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 14 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-40px" }}
      transition={{ duration, delay, ease: [0.22, 1, 0.36, 1] }}
      className={cn("w-full", className)}
    >
      {imageElement}
    </motion.div>
  );
}
