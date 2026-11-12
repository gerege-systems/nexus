"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// The organisation this one is a subsidiary of (migration 00036): a statement about the world, not a
// grant. Only organisations the person belongs to are offered — the server refuses any other.

import { useState } from "react";

import { Select, SelectContent, SelectItem, SelectTrigger } from "@gerege-systems/ui";
import { describeError } from "@/shared/api/error";
import { useResource } from "@/shared/hooks/use-resource";
import { useI18n } from "@/shared/i18n";
import { api } from "@/shell/api";

// Radix Select refuses an empty-string value, so «independent» is carried under a sentinel.
const NONE = "__none__";

export function ParentRow({ canEdit }: { canEdit: boolean }) {
  const { t } = useI18n();
  const [failure, setFailure] = useState("");
  const data = useResource(
    async () => {
      const [org, mine] = await Promise.all([api.getOrganisation(), api.getTenants().catch(() => null)]);
      const others = (mine?.tenants ?? []).filter((x) => x.id !== org.tenant_id).map((x) => ({ id: x.id, name: x.name }));
      // The one recorded stays on offer even if the person has left it, or the selector would read «independent».
      if (org.parent_tenant_id && !others.some((x) => x.id === org.parent_tenant_id))
        others.unshift({ id: org.parent_tenant_id, name: org.parent_name ?? "" });
      return { parent: org.parent_tenant_id || NONE, others };
    },
    { initial: null as { parent: string; others: { id: string; name: string }[] } | null },
  );

  const choose = async (next: string) => {
    setFailure("");
    try {
      await api.updateOrganisation({ parent_tenant_id: next === NONE ? "" : next });
      await data.reload();
    } catch (error) {
      setFailure(describeError(error, t));
    }
  };

  return (
    <li className="flex flex-wrap items-center gap-3 border-b border-line px-5 py-3 last:border-b-0">
      <span className="w-48 shrink-0 text-[13px] text-subtle">{t("core.field.parent_organisation")}</span>
      <Select value={data.data?.parent ?? NONE} disabled={!canEdit || !data.data} onValueChange={(v) => void choose(v)}>
        <SelectTrigger className="w-64" aria-label={t("core.field.parent_organisation")} />
        <SelectContent>
          <SelectItem value={NONE}>{t("core.state.independent")}</SelectItem>
          {(data.data?.others ?? []).map((o) => (
            <SelectItem key={o.id} value={o.id}>
              {o.name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      {failure ? <span className="basis-full text-xs text-danger">{failure}</span> : null}
    </li>
  );
}
