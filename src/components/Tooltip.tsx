import { useCallback, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { HelpCircle } from "lucide-react";

type Side = "top" | "bottom" | "left" | "right";

interface TooltipProps {
  text: string;
  children: ReactNode;
  side?: Side;
  className?: string;
}

const GAP = 8;
const VIEWPORT_PAD = 12;

/**
 * Portal-rendered tooltip pinned at z-[9999] so it always floats above
 * navbars, sticky headers, sidebars, and scrolling containers.
 */
export function Tooltip({ text, children, side = "top", className = "" }: TooltipProps) {
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLSpanElement | null>(null);
  const tipRef = useRef<HTMLSpanElement | null>(null);
  const [coords, setCoords] = useState<{ top: number; left: number; ready: boolean }>({
    top: -9999,
    left: -9999,
    ready: false,
  });

  const updatePosition = useCallback(() => {
    const trigger = triggerRef.current;
    const tip = tipRef.current;
    if (!trigger || !tip) return;

    const r = trigger.getBoundingClientRect();
    const tr = tip.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;

    let resolvedSide: Side = side;
    if (side === "top" && r.top - tr.height - GAP < VIEWPORT_PAD) resolvedSide = "bottom";
    if (side === "bottom" && r.bottom + tr.height + GAP > vh - VIEWPORT_PAD) resolvedSide = "top";
    if (side === "right" && r.right + tr.width + GAP > vw - VIEWPORT_PAD) resolvedSide = "left";
    if (side === "left" && r.left - tr.width - GAP < VIEWPORT_PAD) resolvedSide = "right";

    let top = 0;
    let left = 0;
    if (resolvedSide === "top") {
      top = r.top - tr.height - GAP;
      left = r.left + r.width / 2 - tr.width / 2;
    } else if (resolvedSide === "bottom") {
      top = r.bottom + GAP;
      left = r.left + r.width / 2 - tr.width / 2;
    } else if (resolvedSide === "right") {
      top = r.top + r.height / 2 - tr.height / 2;
      left = r.right + GAP;
    } else {
      top = r.top + r.height / 2 - tr.height / 2;
      left = r.left - tr.width - GAP;
    }

    // Clamp cleanly inside viewport bounds
    left = Math.max(VIEWPORT_PAD, Math.min(left, vw - tr.width - VIEWPORT_PAD));
    top = Math.max(VIEWPORT_PAD, Math.min(top, vh - tr.height - VIEWPORT_PAD));
    setCoords({ top, left, ready: true });
  }, [side]);

  useLayoutEffect(() => {
    if (!open) {
      setCoords((c) => (c.ready ? { ...c, ready: false } : c));
      return;
    }
    updatePosition();
    window.addEventListener("scroll", updatePosition, true);
    window.addEventListener("resize", updatePosition);
    return () => {
      window.removeEventListener("scroll", updatePosition, true);
      window.removeEventListener("resize", updatePosition);
    };
  }, [open, updatePosition, text]);

  return (
    <span
      ref={triggerRef}
      className={`relative inline-flex items-center ${className}`}
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
      onFocus={() => setOpen(true)}
      onBlur={() => setOpen(false)}
    >
      {children}
      {open &&
        typeof document !== "undefined" &&
        createPortal(
          <span
            ref={tipRef}
            role="tooltip"
            style={{
              top: coords.top,
              left: coords.left,
              opacity: coords.ready ? 1 : 0,
            }}
            className="pointer-events-none fixed z-[9999] w-max max-w-[260px] rounded-lg border border-slate-700/80 bg-slate-900 px-3 py-2 text-left text-[12px] font-normal leading-snug text-slate-100 shadow-xl transition-opacity duration-150"
          >
            {text}
          </span>,
          document.body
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
