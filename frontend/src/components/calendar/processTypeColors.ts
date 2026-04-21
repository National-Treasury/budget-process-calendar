import type { CSSProperties } from "react";

/**
 * Shared process-type → color mapping used across the calendar UI
 * (EventChip, MonthCard, CalendarLegend).
 */

/**
 * Determines if text should be light or dark based on the background color.
 * Uses the YIQ color space for contrast calculation.
 */
function getContrastYIQ(hexcolor: string): "white" | "slate-900" {
  const hex = hexcolor.replace("#", "");
  const r = parseInt(hex.substring(0, 2), 16);
  const g = parseInt(hex.substring(2, 4), 16);
  const b = parseInt(hex.substring(4, 6), 16);
  const yiq = (r * 299 + g * 587 + b * 114) / 1000;
  return yiq >= 150 ? "slate-900" : "white";
}

/** 
 * Returns dynamic CSS styles for a given process type hex color.
 */
export function getProcessTypeStyles(hex?: string | null): { style: CSSProperties; isDarkText: boolean } {
  const fallback = "#64748b";
  const color = hex || fallback;
  const contrastClass = getContrastYIQ(color);
  
  return {
    style: { 
      backgroundColor: color,
      borderColor: color, // Often used for borders on chips
    },
    isDarkText: contrastClass === "slate-900",
  };
}

/** Legacy chip color classes (background + hover + border) for EventChip */
export function getProcessTypeChipColor(typeName: string): string {
  const name = typeName.toLowerCase();

  if (name.includes("internal")) return "bg-violet-500 hover:bg-violet-600 border-violet-600";
  if (name.includes("treasury")) return "bg-emerald-500 hover:bg-emerald-600 border-emerald-600";
  if (name.includes("department")) return "bg-amber-400 hover:bg-amber-500 border-amber-600 text-slate-900";
  if (name.includes("executive")) return "bg-sky-400 hover:bg-sky-500 border-sky-500 text-slate-900";
  if (name.includes("legislative")) return "bg-rose-500 hover:bg-rose-600 border-rose-600";

  return "bg-slate-900 hover:bg-slate-800 border-slate-950 text-white";
}

/** Legacy simple dot/swatch color class for MonthCard dots and legend swatches */
export function getProcessTypeDotColor(typeName: string): string {
  const name = typeName.toLowerCase();

  if (name.includes("internal")) return "bg-violet-500";
  if (name.includes("treasury")) return "bg-emerald-500";
  if (name.includes("department")) return "bg-amber-400";
  if (name.includes("executive")) return "bg-sky-400";
  if (name.includes("legislative")) return "bg-rose-500";

  return "bg-slate-900";
}
