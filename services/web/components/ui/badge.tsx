import type { HTMLAttributes } from "react";
import { cn } from "@/lib/utils";

export function Badge({ className, ...props }: HTMLAttributes<HTMLSpanElement>) {
  return (
    <span
      className={cn("inline-flex rounded-md bg-board-100 px-2 py-1 text-xs font-semibold text-board-800", className)}
      {...props}
    />
  );
}
