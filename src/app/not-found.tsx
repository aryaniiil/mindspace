import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-5 px-6 text-center">
      <span className="font-mono text-mono-sm text-light-primary dark:text-dark-primary">404</span>
      <h1 className="font-headline text-headline-lg">This session doesn&apos;t exist</h1>
      <p className="max-w-md font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
        It may have been deleted, or the link is out of date. Start a new session to keep learning.
      </p>
      <Button asChild>
        <Link href="/chat">Back to workspace</Link>
      </Button>
    </main>
  );
}
