// shadcn/ui's Popover, on the notebook's card.

import type { ComponentProps } from "react";
import { Popover as PopoverPrimitive } from "radix-ui";
import { cn } from "../../lib/cn";

export const Popover = PopoverPrimitive.Root;

/** Looks like a field: it opens what fills it. */
export function PopoverTrigger({ className, ...props }: ComponentProps<typeof PopoverPrimitive.Trigger>) {
  return (
    <PopoverPrimitive.Trigger
      data-slot="popover-trigger"
      className={cn(
        "flex min-h-11 w-fit cursor-pointer items-center gap-2.5 rounded-md border-[1.5px] border-border bg-field px-3 py-2 text-base whitespace-nowrap [&>svg]:size-4 [&>svg]:shrink-0 [&>svg]:opacity-60",
        className,
      )}
      {...props}
    />
  );
}

export function PopoverContent({ className, ...props }: ComponentProps<typeof PopoverPrimitive.Content>) {
  return (
    <PopoverPrimitive.Portal>
      <PopoverPrimitive.Content
        data-slot="popover-content"
        align="start"
        sideOffset={4}
        collisionPadding={8}
        className={cn(
          "z-50 w-fit rounded-md border border-border bg-popover font-sans text-popover-foreground shadow-lg outline-hidden",
          className,
        )}
        {...props}
      />
    </PopoverPrimitive.Portal>
  );
}
