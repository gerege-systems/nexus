"use client";

// Numbered pagination: prev/next, first/last, a page-size switch and the «N-с a–b» line. The former
// library's API (page, pageCount, onPageChange, totalItems, pageSize…), drawn in shadcn's language.

import type { ComponentProps } from "react";
import { useId } from "react";
import { ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { Select, SelectContent, SelectItem, SelectTrigger } from "@/components/ui/select";
import { uiStrings } from "@/components/ui/strings";

type Labels = typeof uiStrings.pagination;

interface PaginationProps extends Omit<ComponentProps<"nav">, "children"> {
  page: number;
  pageCount: number;
  onPageChange: (page: number) => void;
  totalItems?: number;
  pageSize?: number;
  pageSizeOptions?: number[];
  onPageSizeChange?: (size: number) => void;
  showJump?: boolean;
  labels?: Partial<Labels>;
}

function range(current: number, total: number): (number | "gap")[] {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
  const start = Math.max(2, current - 1);
  const end = Math.min(total - 1, current + 1);
  const out: (number | "gap")[] = [1];
  if (start > 2) out.push("gap");
  for (let i = start; i <= end; i++) out.push(i);
  if (end < total - 1) out.push("gap");
  out.push(total);
  return out;
}

const nav =
  "inline-flex size-8 items-center justify-center rounded-md text-muted-foreground outline-none transition-colors hover:bg-(--accent) hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:pointer-events-none disabled:opacity-50";

export function Pagination({
  page,
  pageCount,
  onPageChange,
  totalItems,
  pageSize,
  pageSizeOptions,
  onPageSizeChange,
  showJump = true,
  labels: given,
  className,
  ...props
}: PaginationProps) {
  const l = { ...uiStrings.pagination, ...given };
  const sizeId = useId();
  const empty = !totalItems || pageCount <= 0;
  const from = empty || pageSize === undefined ? 0 : (page - 1) * pageSize + 1;
  const to = empty || pageSize === undefined ? 0 : Math.min(page * pageSize, totalItems!);
  const go = (p: number) => p >= 1 && p <= pageCount && p !== page && onPageChange(p);
  const atStart = page <= 1 || pageCount <= 0;
  const atEnd = page >= pageCount;
  return (
    <nav
      data-slot="pagination"
      aria-label={props["aria-label"] ?? l.nav}
      className={cn("flex flex-wrap items-center justify-between gap-3", className)}
      {...props}
    >
      <div className="flex items-center gap-3 text-sm text-muted-foreground">
        {totalItems !== undefined && pageSize !== undefined ? (
          <span className="tabular-nums">{l.showing(from, to, totalItems)}</span>
        ) : null}
        {pageSizeOptions && onPageSizeChange && pageSize !== undefined ? (
          <>
            <label htmlFor={sizeId} className="sr-only">
              {l.rowsPerPage}
            </label>
            <Select value={String(pageSize)} onValueChange={(v) => onPageSizeChange(Number(v))}>
              <SelectTrigger id={sizeId} size="sm" className="w-[7.5rem] whitespace-nowrap" />
              <SelectContent>
                {pageSizeOptions.map((s) => (
                  <SelectItem key={s} value={String(s)}>
                    {l.perPage(s)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </>
        ) : null}
      </div>
      <ul className="flex items-center gap-1">
        {showJump ? (
          <li className="hidden sm:block">
            <button type="button" aria-label={l.first} disabled={atStart} onClick={() => go(1)} className={nav}>
              <ChevronsLeft className="size-4" aria-hidden />
            </button>
          </li>
        ) : null}
        <li>
          <button type="button" aria-label={l.prev} disabled={atStart} onClick={() => go(page - 1)} className={nav}>
            <ChevronLeft className="size-4" aria-hidden />
          </button>
        </li>
        <li className="px-2 text-sm text-muted-foreground tabular-nums sm:hidden" aria-current="page">
          {page} / {pageCount}
        </li>
        {range(page, pageCount).map((p, i) =>
          p === "gap" ? (
            <li key={`gap-${i}`} className="hidden px-2 text-muted-foreground sm:block">
              …
            </li>
          ) : (
            <li key={p} className="hidden sm:block">
              <button
                type="button"
                aria-label={l.page(p)}
                aria-current={p === page ? "page" : undefined}
                onClick={() => go(p)}
                className={cn(
                  nav,
                  "tabular-nums",
                  p === page && "bg-primary font-medium text-primary-foreground hover:bg-primary/90 hover:text-primary-foreground",
                )}
              >
                {p}
              </button>
            </li>
          ),
        )}
        <li>
          <button type="button" aria-label={l.next} disabled={atEnd} onClick={() => go(page + 1)} className={nav}>
            <ChevronRight className="size-4" aria-hidden />
          </button>
        </li>
        {showJump ? (
          <li className="hidden sm:block">
            <button type="button" aria-label={l.last} disabled={atEnd} onClick={() => go(pageCount)} className={nav}>
              <ChevronsRight className="size-4" aria-hidden />
            </button>
          </li>
        ) : null}
      </ul>
    </nav>
  );
}
