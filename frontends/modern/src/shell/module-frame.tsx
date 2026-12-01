"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 *
 * A compiled module's own page in a same-origin frame, inside whatever shell
 * renders this (the workspace Layout or the console). The frame's address
 * carries the context once; a change of language or theme is posted rather
 * than reloading the page, and a change of tenant reloads it, because the
 * session it was drawn for is not the one it now runs in.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Alert } from "@/components/ui/alert";
import { useI18n } from "@/shared/i18n";
import { useTheme } from "@/shell/theme";
import { contextMessage, framePagePath, frameSrc, type FrameContext } from "@/shell/module-frame-context";

export default function ModuleFrame({ segments, tenant }: { segments: readonly string[]; tenant: string }) {
  const { t, locale } = useI18n();
  const { resolvedMode } = useTheme();
  const frame = useRef<HTMLIFrameElement>(null);
  const context: FrameContext = useMemo(() => ({ tenant, lang: locale, theme: resolvedMode }), [tenant, locale, resolvedMode]);
  const latest = useRef(context);
  // The query is the context the page first opened with; the message is the
  // current one. Language and theme are posted, so changing them does not
  // reload the module's page — only the page or the tenant does.
  const [opened] = useState(context);
  const path = framePagePath(segments);
  const query = useSearchParams().toString();
  const src = useMemo(
    () => (path ? frameSrc(path, { ...opened, tenant }, new URLSearchParams(query)) : null),
    [path, opened, tenant, query],
  );

  // Only the window we framed, only on our own origin.
  const post = useCallback(() => {
    frame.current?.contentWindow?.postMessage(contextMessage(latest.current), location.origin);
  }, []);

  useEffect(() => {
    latest.current = context;
    post();
  }, [context, post]);

  if (!src) {
    return (
      <div className="mx-auto max-w-xl p-6">
        <Alert variant="danger" live>
          {t("web.miniapp.not_found")}
        </Alert>
      </div>
    );
  }

  return (
    <div className="flex h-[calc(100dvh-8rem)] min-h-96 flex-col">
      <iframe
        ref={frame}
        src={src}
        title={segments.join(" / ")}
        // Same origin, so its scan screens may use the camera (the server
        // sends camera=(self) for /r/ only).
        allow="camera"
        className="h-full w-full flex-1 rounded-lg border border-line bg-surface"
        onLoad={post}
      />
    </div>
  );
}
