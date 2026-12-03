import Link from "next/link";
import { AuthForm } from "@/components/auth/auth-form";
import { Icon } from "@/components/ui/icon";

export default function LoginPage() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-6 bg-light-background dark:bg-dark-background px-5 py-12">
      <Link href="/chat" className="flex items-center gap-2.5">
        <svg width="22" height="22" viewBox="0 0 20 20" fill="none" aria-hidden="true" className="text-light-primary dark:text-dark-primary">
          <rect x="2" y="2" width="7" height="7" rx="1.5" stroke="currentColor" strokeWidth="1.6" />
          <rect x="11" y="2" width="7" height="7" rx="1.5" stroke="currentColor" strokeWidth="1.6" strokeOpacity="0.45" />
          <rect x="2" y="11" width="7" height="7" rx="1.5" stroke="currentColor" strokeWidth="1.6" strokeOpacity="0.45" />
          <rect x="11" y="11" width="7" height="7" rx="1.5" fill="currentColor" />
        </svg>
        <span className="font-headline text-title-lg tracking-tight">MINDSPACE</span>
      </Link>
      <AuthForm />
      <p className="flex items-center gap-1.5 font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
        <Icon name="auto_awesome" className="text-[15px] text-light-primary dark:text-dark-primary" />
        Adaptive lessons, persistent memory, measurable progress.
      </p>
    </main>
  );
}
