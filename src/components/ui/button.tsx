import type { ComponentProps } from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva } from "class-variance-authority";
import { cn } from "@/lib/utils";

const variants = cva(
  "inline-flex items-center justify-center rounded-xl font-bold min-h-11 px-4 text-sm transition-colors disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer",
  {
    variants: {
      variant: {
        default: "bg-primary text-white hover:bg-red-800",
        outline:
          "border border-slate-200 bg-white text-slate-800 hover:bg-slate-50",
      },
    },
    defaultVariants: { variant: "default" },
  },
);

export function Button({
  asChild,
  variant,
  className,
  ...props
}: ComponentProps<"button"> & {
  asChild?: boolean;
  variant?: "default" | "outline";
}) {
  const Element = asChild ? Slot : "button";
  return (
    <Element className={cn(variants({ variant }), className)} {...props} />
  );
}
