// shadcn/ui's Calendar (react-day-picker), one day to pick, in the notebook's
// hand. A day can carry a word under its number (marks).

import { type ComponentProps, createContext, useContext, useEffect, useRef } from "react";
import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react";
import { type DayButton, DayPicker } from "react-day-picker";
import { cn } from "../../lib/cn";

const arrow =
  "flex size-10 cursor-pointer items-center justify-center rounded-md hover:bg-accent aria-disabled:cursor-default aria-disabled:opacity-30";

/** Read by each day: the days' component stays the same one from a render to
 *  the next, or the focus would be lost. */
const Marks = createContext<((day: Date) => string | undefined) | undefined>(undefined);

type Props = ComponentProps<typeof DayPicker> & {
  /** The word under a day, if it has one. */
  markOf?: (day: Date) => string | undefined;
};

export function Calendar({ className, markOf, ...props }: Props) {
  return (
    <Marks value={markOf}>
      <DayPicker
        showOutsideDays
        data-slot="calendar"
        className={cn("p-3", className)}
        classNames={{
          months: "relative",
          month: "flex flex-col gap-2",
          nav: "absolute inset-x-0 top-0 flex justify-between",
          button_previous: arrow,
          button_next: arrow,
          month_caption: "flex h-10 items-center justify-center font-hand text-2xl font-bold",
          month_grid: "border-collapse",
          weekday: "size-10 text-xs font-normal text-muted-foreground",
          day: "size-10 text-center",
          outside: "opacity-35",
          disabled: "opacity-35",
          hidden: "invisible",
        }}
        components={{ Chevron, DayButton: Day }}
        {...props}
      />
    </Marks>
  );
}

function Chevron({ orientation }: { orientation?: string }) {
  return orientation === "left" ? <ChevronLeftIcon className="size-5" /> : <ChevronRightIcon className="size-5" />;
}

function Day({ day, modifiers, className: _, children, ...props }: ComponentProps<typeof DayButton>) {
  const mark = useContext(Marks)?.(day.date);
  const button = useRef<HTMLButtonElement>(null);
  // The arrow keys go from day to day.
  useEffect(() => {
    if (modifiers.focused) button.current?.focus();
  }, [modifiers.focused]);

  return (
    <button
      ref={button}
      type="button"
      className={cn(
        "flex size-10 cursor-pointer flex-col items-center justify-center rounded-md text-[15px] leading-none hover:bg-accent",
        modifiers.today && "border-[1.5px] border-primary",
        modifiers.selected && "bg-primary text-primary-foreground hover:bg-primary",
      )}
      {...props}
    >
      {children}
      {mark && <span className={cn("mt-0.5 text-[10px] font-semibold text-primary", modifiers.selected && "text-inherit")}>{mark}</span>}
    </button>
  );
}
