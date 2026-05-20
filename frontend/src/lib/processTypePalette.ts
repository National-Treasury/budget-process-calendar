export const DEFAULT_PROCESS_TYPE_COLOR = "#8c1603";
export const NEUTRAL_PROCESS_TYPE_COLOR = "#64748b";

export const PROCESS_TYPE_COLOR_OPTIONS = [
  { label: "National red", value: "#8c1603" },
  { label: "Treasury green", value: "#166534" },
  { label: "Royal blue", value: "#1d4ed8" },
  { label: "Amber", value: "#b45309" },
  { label: "Violet", value: "#7c3aed" },
  { label: "Teal", value: "#0f766e" },
  { label: "Rose", value: "#be123c" },
  { label: "Indigo", value: "#4338ca" },
  { label: "Lime", value: "#4d7c0f" },
  { label: "Cyan", value: "#0e7490" },
  { label: "Orange", value: "#c2410c" },
  { label: "Fuchsia", value: "#a21caf" },
  { label: "Emerald", value: "#047857" },
  { label: "Pink", value: "#db2777" },
  { label: "Sky", value: "#0284c7" },
  { label: "Charcoal", value: "#334155" },
] as const;

export function getNextProcessTypeColor(usedColors: string[] = []) {
  const normalizedUsedColors = usedColors.map((color) => color.toLowerCase());
  return (
    PROCESS_TYPE_COLOR_OPTIONS.find(({ value }) => !normalizedUsedColors.includes(value.toLowerCase()))?.value ??
    DEFAULT_PROCESS_TYPE_COLOR
  );
}

export function getDistinctFallbackProcessTypeColor(name: string, color?: string | null) {
  if (color && color.toLowerCase() !== NEUTRAL_PROCESS_TYPE_COLOR) {
    return color;
  }

  const hash = Array.from(name).reduce((total, char) => total + char.charCodeAt(0), 0);
  return PROCESS_TYPE_COLOR_OPTIONS[hash % PROCESS_TYPE_COLOR_OPTIONS.length].value;
}
