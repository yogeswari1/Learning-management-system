import {
  FileText,
  Headphones,
  Link2,
  Package,
  Video,
  type LucideIcon,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import type { MediaType } from "@/lib/modules-api";

interface MediaTypeBadgeProps {
  mediaType: MediaType;
}

const MEDIA_META: Record<MediaType, { label: string; icon: LucideIcon }> = {
  video: { label: "Video", icon: Video },
  pdf: { label: "PDF", icon: FileText },
  document: { label: "Document", icon: FileText },
  audio: { label: "Audio", icon: Headphones },
  scorm: { label: "SCORM", icon: Package },
  link: { label: "External Link", icon: Link2 },
};

export function MediaTypeBadge({ mediaType }: MediaTypeBadgeProps) {
  const meta = MEDIA_META[mediaType] ?? MEDIA_META.video;
  const Icon = meta.icon;

  return (
    <Badge variant="teal">
      <Icon className="size-3" />
      <span>{meta.label}</span>
    </Badge>
  );
}
