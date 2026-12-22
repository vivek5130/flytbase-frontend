import { useState, type ReactNode } from "react";
import { HelpCircle } from "lucide-react";

type Side = "top" | "bottom" | "left" | "right";

const POS_CLASSES: Record<Side, string> = {
  top: "bottom-full left-1/2 -translate-x-1/2 mb-2",
  bottom: "top-full left-1/2 -translate-x-1/2 mt-2",
  left: "right-full top-1/2 -translate-y-1/2 mr-2.5",
  right: "left-full top-1/2 -translate-y-1/2 ml-2.5",
};

interface TooltipProps {
  text: string;
  children: ReactNode;
  side?: Side;
  className?: string;
}

/** Crisp hover & keyboard-focus tooltip for keeping screens uncluttered. */
export function Tooltip({ text, children, side = "top", className = "" }: TooltipProps) {
  const [open, setOpen] = useState(false);

  return (
    <span
      className={`relative inline-flex items-center ${className}`}
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
      onFocus={() => setOpen(true)}
      onBlur={() => setOpen(false)}
    >
      {children}
      {open && (
        <span
          role="tooltip"
          className={`pointer-events-none absolute z-50 w-max max-w-[260px] rounded-lg border border-slate-700/80 bg-slate-900 px-3 py-2 text-left text-[12px] font-normal leading-snug text-slate-100 shadow-lg animate-pop-in ${POS_CLASSES[side]}`}
        >
          {text}
        </span>
      )}
    </span>
  );
}

/** Compact "?" info icon that reveals detailed guidance on hover or focus. */
export function InfoTip({ text, side = "top" }: { text: string; side?: Side }) {
  return (
    <Tooltip text={text} side={side}>
      <button
        type="button"
        aria-label={text}
        className="inline-flex h-4 w-4 items-center justify-center rounded-full text-slate-400 transition-colors hover:text-sky-600 focus:text-sky-600 focus:outline-none"
      >
        <HelpCircle className="h-3.5 w-3.5" />
      </button>
    </Tooltip>
  );
}
