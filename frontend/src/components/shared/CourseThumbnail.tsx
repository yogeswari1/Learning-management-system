import { useState } from "react";
import { BookOpen } from "lucide-react";

import { cn } from "@/lib/utils";

interface CourseThumbnailProps {
  src?: string | null;
  alt: string;
  className?: string;
  iconClassName?: string;
}

/** Resilient course thumbnail displaying crisp SVG/image media with automatic fallback on broken URLs. */
export function CourseThumbnail({
  src,
  alt,
  className,
  iconClassName = "size-5",
}: CourseThumbnailProps) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const canRenderImg = Boolean(src) && failedSrc !== src;

  if (!canRenderImg) {
    return (
      <div
        className={cn(
          "flex items-center justify-center bg-gradient-to-br from-[#F5F3FF] via-[#EDE9FE] to-[#DDD6FE] text-[#6D28D9]",
          className
        )}
      >
        <BookOpen className={iconClassName} aria-hidden="true" />
      </div>
    );
  }

  return (
    <img
      src={src ?? ""}
      alt={alt}
      onError={() => setFailedSrc(src ?? null)}
      className={cn("object-cover", className)}
    />
  );
}
