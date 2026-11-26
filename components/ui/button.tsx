import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import * as React from "react";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl text-sm font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-[#ffb000] focus-visible:ring-offset-2 focus-visible:ring-offset-[#100e0c] disabled:pointer-events-none disabled:opacity-40 [&_svg]:size-4 shrink-0",
  {
    variants: {
      variant: {
        default: "bg-[#f3ead7] text-[#16130f] hover:bg-white",
        danger: "bg-[#ff2d2d] text-white hover:bg-[#ff5148]",
        lime: "bg-[#d6ff4a] text-[#16190a] hover:bg-[#e5ff86]",
        ghost: "bg-transparent text-[#f3ead7] hover:bg-white/8",
        line: "border border-white/15 bg-white/4 text-[#f3ead7] hover:bg-white/8",
      },
      size: {
        default: "h-11 px-4",
        lg: "h-12 px-5 text-base",
        icon: "size-11",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  },
);

function Button({
  className,
  variant,
  size,
  asChild = false,
  ...props
}: React.ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & { asChild?: boolean }) {
  const Comp = asChild ? Slot : "button";
  return (
    <Comp
      data-slot="button"
      className={cn(buttonVariants({ variant, size }), className)}
      {...props}
    />
  );
}

export { Button, buttonVariants };
