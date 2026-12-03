import { parseInline } from "@/lib/utils";

/** Renders backtick code and **bold** only — never raw HTML. */
export function InlineText({ text }: { text: string }) {
  return (
    <>
      {parseInline(text).map((segment, index) => {
        if (segment.kind === "code") {
          return (
            <code
              key={index}
              className="rounded-sm bg-light-surface-container dark:bg-dark-surface-container px-1.5 py-0.5 font-mono text-mono-md text-light-on-surface dark:text-dark-on-surface"
            >
              {segment.value}
            </code>
          );
        }
        if (segment.kind === "strong") {
          return (
            <strong key={index} className="font-semibold">
              {segment.value}
            </strong>
          );
        }
        return <span key={index}>{segment.value}</span>;
      })}
    </>
  );
}
