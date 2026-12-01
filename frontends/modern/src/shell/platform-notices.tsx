"use client";

import { Alert } from "@/components/ui/alert";
import { cn } from "@/lib/utils";

/**
 * What the platform is telling everybody: a maintenance window, or an
 * announcement an operator broadcast from the console.
 *
 * Above the chrome and not dismissible, like the impersonation banner beside
 * it, because both answer a question somebody is about to ask support: "why
 * can I not save this" and "what is happening tonight". A notice that can be
 * closed is a notice the next person does not see.
 */
export function PlatformNotices({ notices }: { notices?: Array<{ kind: string; title: string; body: string }> }) {
  if (!notices?.length) return null;
  return (
    <>
      {notices.map((notice, index) => (
        <Alert
          key={index}
          live
          icon={false}
          variant={notice.kind === "warning" ? "warning" : notice.kind === "maintenance" ? "default" : "info"}
          className={cn(
            "shrink-0 rounded-none border-x-0 border-t-0 px-4 py-2",
            notice.kind === "maintenance" && "border-transparent bg-foreground text-background",
          )}
        >
          <strong className="font-medium">{notice.title}</strong>
          {notice.body && <span className="ms-2 opacity-90">{notice.body}</span>}
        </Alert>
      ))}
    </>
  );
}
