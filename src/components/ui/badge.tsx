import { cn } from "@/lib/utils";

export function Badge({
  children,
  className,
  tone = "neutral",
}: {
  children: React.ReactNode;
  className?: string;
  tone?: "neutral" | "primary" | "success" | "warning" | "error";
}) {
  const tones = {
    neutral: "bg-light-surface-container dark:bg-dark-surface-container text-light-on-surface-variant dark:text-dark-on-surface-variant",
    primary: "bg-light-primary-container dark:bg-dark-primary-container text-light-on-primary-container dark:text-dark-on-primary-container",
    success: "bg-light-success-container dark:bg-dark-success-container text-light-on-success-container dark:text-dark-on-success-container",
    warning: "bg-light-warning-container dark:bg-dark-warning-container text-light-on-warning-container dark:text-dark-on-warning-container",
    error: "bg-light-error-container dark:bg-dark-error-container text-light-on-error-container dark:text-dark-on-error-container",
  };
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-sm px-1.5 py-0.5 font-label text-label-sm",
        tones[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}
