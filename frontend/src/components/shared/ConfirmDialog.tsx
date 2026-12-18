import { AlertTriangle } from "lucide-react";

import { Modal } from "@/components/shared/Modal";
import { Button } from "@/components/ui/button";

interface ConfirmDialogProps {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: "destructive" | "brand";
  isLoading?: boolean;
}

/** Uniform confirmation dialog for destructive or high-impact portal actions. */
export function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title,
  description,
  confirmLabel = "Confirm",
  cancelLabel = "Cancel",
  tone = "destructive",
  isLoading = false,
}: ConfirmDialogProps) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      maxWidthClass="max-w-md"
      footer={
        <>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onClose}
            disabled={isLoading}
          >
            {cancelLabel}
          </Button>
          <Button
            type="button"
            size="sm"
            variant={tone === "destructive" ? "destructive" : "default"}
            onClick={onConfirm}
            disabled={isLoading}
          >
            {isLoading ? "Processing..." : confirmLabel}
          </Button>
        </>
      }
    >
      <div className="flex items-start gap-3">
        <div
          className={
            tone === "destructive"
              ? "flex size-9 shrink-0 items-center justify-center rounded-lg bg-red-50 text-[#DC2626]"
              : "flex size-9 shrink-0 items-center justify-center rounded-lg bg-[#F5F3FF] text-[#6D28D9]"
          }
        >
          <AlertTriangle className="size-4" />
        </div>
        <p className="text-sm leading-relaxed text-[#64748B]">{description}</p>
      </div>
    </Modal>
  );
}
