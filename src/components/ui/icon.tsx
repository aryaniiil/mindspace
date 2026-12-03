import { cn } from "@/lib/utils";

/** Material Symbols Outlined icon, matching the supplied design file. */
export function Icon({ name, className }: { name: string; className?: string }) {
  return (
    <span className={cn("material-symbols-outlined", className)} aria-hidden="true">
      {name}
    </span>
  );
}
