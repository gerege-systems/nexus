"use client";

/**
 * developer.* — who is here decides the frame. The session is the platform's (/api/v1/auth/me). A stranger at the
 * front door meets the landing (developer-landing); on a goal or the reference they read it in the console's three
 * panels, its first step «Нэвтрэх». A signed-in developer gets the console (console-frame): the goals, their steps.
 */
import { useCallback, useEffect, useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";

import { ErrorState } from "@/components/ui/error-state";
import { Spinner } from "@/components/ui/spinner";
import DeveloperLanding from "@/features/dev/developer-landing";
import { ConsoleFrame } from "@/features/dev/console-frame";
import type { Me } from "@/features/dev/console-data";
import { api } from "@/shell/api";

export default function DeveloperConsole({
  children,
  docs = "/dev/docs",
  docsBase = "",
}: {
  children: ReactNode;
  docs?: string;
  /** The docs site's origin (`https://<DOCS_HOST>`), or "" for this host's own /docs. */
  docsBase?: string;
}) {
  const pathname = usePathname() || "/dev";
  const home = pathname === "/" || pathname === "/dev";
  const [me, setMe] = useState<Me | null | undefined>(undefined);
  const [failed, setFailed] = useState(false);

  const read = useCallback(() => {
    api.getMe().then(setMe, (error: { status?: number }) => (error?.status === 401 ? setMe(null) : setFailed(true)));
  }, []);
  useEffect(read, [read]);

  if (failed) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-background p-4">
        <ErrorState
          variant="generic"
          onRetry={() => {
            setFailed(false);
            read();
          }}
        />
      </div>
    );
  }
  if (me === undefined) {
    return (
      <div className="grid min-h-dvh place-items-center bg-background">
        <Spinner size="lg" tone="neutral" />
      </div>
    );
  }
  if (me === null && home) return <DeveloperLanding next="/dev" docsBase={docsBase} />;
  return (
    <ConsoleFrame me={me} path={pathname} docs={docs}>
      {children}
    </ConsoleFrame>
  );
}
