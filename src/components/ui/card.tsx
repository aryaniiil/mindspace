import * as React from "react";
import { cn } from "@/lib/utils";

export const Card = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
  ({ className, ...props }, ref) => (
    <div
      ref={ref}
      className={cn(
        "rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant",
        className,
      )}
      {...props}
    />
  ),
);
Card.displayName = "Card";

export function Separator({ className }: { className?: string }) {
  return <div className={cn("border-t border-light-outline-variant dark:border-dark-outline-variant", className)} />;
}

export function Skeleton({ className }: { className?: string }) {
  return (
    <div
      className={cn(
        "animate-skeleton-pulse rounded bg-light-surface-container dark:bg-dark-surface-container",
        className,
      )}
    />
  );
}
