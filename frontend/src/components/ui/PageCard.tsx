import type { ReactNode } from "react";
import { cn } from "../../lib/utils";

export default function PageCard({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return <div className={cn("panel p-4 md:p-5", className)}>{children}</div>;
}
