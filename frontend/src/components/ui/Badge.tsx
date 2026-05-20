import type { ReactNode } from "react";
import { cn } from "../../lib/utils";

type Tone = "success" | "warning" | "danger" | "neutral";

const toneClasses: Record<Tone, string> = {
  success: "bg-treasury-100 text-treasury-800",
  warning: "bg-amber-100 text-amber-900",
  danger: "bg-rose-100 text-rose-700",
  neutral: "bg-treasury-50 text-treasury-800",
};

export default function Badge({ children, tone = "neutral", className }: { children: ReactNode; tone?: Tone; className?: string }) {
  return <span className={cn("inline-flex rounded-full px-3 py-1 text-xs font-medium", toneClasses[tone], className)}>{children}</span>;
}
