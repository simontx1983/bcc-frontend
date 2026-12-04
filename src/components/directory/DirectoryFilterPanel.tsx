import type { ReactNode } from "react";

/** The shared directory shell; each list supplies only its supported filters. */
export function DirectoryFilterPanel({ children, footer, label = "Directory filters" }: {
  children: ReactNode;
  footer?: ReactNode;
  label?: string;
}) {
  return (
    <section aria-label={label} className="bcc-panel flex flex-col gap-5 p-5">
      {children}
      {footer !== undefined && (
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-dashed border-bcc-border pt-4">
          {footer}
        </div>
      )}
    </section>
  );
}
