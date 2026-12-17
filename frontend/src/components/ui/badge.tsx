import { mergeProps } from "@base-ui/react/merge-props"
import { useRender } from "@base-ui/react/use-render"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "cn"

const badgeVariants = cva(
  "group/badge inline-flex h-5 w-fit shrink-0 items-center justify-center gap-1 overflow-hidden rounded-md border px-2 py-0.5 text-[11px] font-semibold tracking-wide whitespace-nowrap transition-colors focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40 has-data-[icon=inline-end]:pr-1.5 has-data-[icon=inline-start]:pl-1.5 [&>svg]:pointer-events-none [&>svg]:size-3!",
  {
    variants: {
      variant: {
        default: "border-[#DDD6FE] bg-[#F5F3FF] text-[#6D28D9]",
        brand: "border-[#DDD6FE] bg-[#F5F3FF] text-[#6D28D9]",
        secondary:
          "border-[#E2E8F0] bg-slate-100 text-[#64748B]",
        teal: "border-[#DDD6FE] bg-[#F5F3FF] text-[#6D28D9]",
        navy: "border-[#171717] bg-[#171717] text-white",
        success: "border-green-200 bg-green-50 text-[#16A34A]",
        warning: "border-amber-200 bg-amber-50 text-[#D97706]",
        error: "border-red-200 bg-red-50 text-[#DC2626]",
        destructive:
          "border-red-200 bg-red-50 text-[#DC2626] focus-visible:ring-destructive/20",
        outline:
          "border-[#E2E8F0] bg-white text-[#171717] [a]:hover:bg-[#F8FAFC]",
        ghost:
          "border-transparent hover:bg-[#F8FAFC] hover:text-[#171717]",
        link: "border-transparent text-[#6D28D9] underline-offset-4 hover:underline",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
)

function Badge({
  className,
  variant = "default",
  render,
  ...props
}: useRender.ComponentProps<"span"> & VariantProps<typeof badgeVariants>) {
  return useRender({
    defaultTagName: "span",
    props: mergeProps<"span">(
      {
        className: cn(badgeVariants({ variant }), className),
      },
      props
    ),
    render,
    state: {
      slot: "badge",
      variant,
    },
  })
}

export { Badge, badgeVariants }