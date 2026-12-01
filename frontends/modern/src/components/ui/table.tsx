"use client";

import * as React from "react";
import { ArrowDownIcon, ArrowUpDownIcon, ArrowUpIcon } from "lucide-react";

import { cn } from "@/lib/utils";
import { uiStrings } from "@/components/ui/strings";

// shadcn/ui new-york-v4 `table`, with upstream's class strings, plus: Table `containerClassName`, `maxHeight`
// and `scrollLabel` (the scroll container is a labelled tab stop); TableRow `selected`;
// TableHead `align` + `uppercase`; TableCell `align`; TableSortHeader.
function Table({
  className,
  containerClassName,
  maxHeight,
  scrollLabel,
  ...props
}: React.ComponentProps<"table"> & { containerClassName?: string; maxHeight?: React.CSSProperties["maxHeight"]; scrollLabel?: string }) {
  return (
    // Whether the wrapper overflows is not knowable statically, so it is always a tab stop.
    <div
      data-slot="table-container"
      role="group"
      aria-label={scrollLabel ?? uiStrings.table.scrollRegion}
      tabIndex={0}
      className={cn(
        "relative isolate w-full overflow-auto",
        "outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50",
        containerClassName,
      )}
      style={maxHeight !== undefined ? { maxHeight } : undefined}
    >
      <table data-slot="table" className={cn("w-full caption-bottom border-collapse text-sm", className)} {...props} />
    </div>
  );
}

function TableHeader({ className, ...props }: React.ComponentProps<"thead">) {
  return <thead data-slot="table-header" className={cn("sticky top-0 z-10 bg-card", "[&_tr]:border-b", className)} {...props} />;
}

function TableBody({ className, ...props }: React.ComponentProps<"tbody">) {
  return <tbody data-slot="table-body" className={cn("[&_tr:last-child]:border-0", className)} {...props} />;
}

function TableFooter({ className, ...props }: React.ComponentProps<"tfoot">) {
  return <tfoot data-slot="table-footer" className={cn("border-t bg-muted/50 font-medium [&>tr]:last:border-b-0", className)} {...props} />;
}

function TableRow({ className, selected, role, ...props }: React.ComponentProps<"tr"> & { selected?: boolean }) {
  return (
    <tr
      data-slot="table-row"
      role={role}
      data-state={selected ? "selected" : undefined}
      aria-selected={selected && role === "row" ? true : undefined}
      className={cn("border-b transition-colors hover:bg-muted/50 has-aria-expanded:bg-muted/50 data-[state=selected]:bg-muted", className)}
      {...props}
    />
  );
}

type TableCellAlign = "left" | "center" | "right";

const aligns: Record<TableCellAlign, string> = {
  left: "text-left",
  center: "text-center",
  // Numeric columns: right-aligned with tabular figures so digits line up.
  right: "text-right tabular",
};

type TableHeadProps = Omit<React.ComponentProps<"th">, "align"> & { align?: TableCellAlign; uppercase?: boolean };

function TableHead({ className, uppercase = false, align = "left", ...props }: TableHeadProps) {
  return (
    <th
      data-slot="table-head"
      className={cn(
        "h-10 px-2 align-middle font-medium whitespace-nowrap text-foreground",
        aligns[align],
        uppercase && "tracking-wide uppercase",
        "[&:has([role=checkbox])]:w-10 [&:has([role=checkbox])]:pr-0 [&>[role=checkbox]]:translate-y-[2px]",
        className,
      )}
      {...props}
    />
  );
}

type TableCellProps = Omit<React.ComponentProps<"td">, "align"> & { align?: TableCellAlign };

function TableCell({ className, align = "left", ...props }: TableCellProps) {
  return (
    <td
      data-slot="table-cell"
      className={cn("p-2 align-middle [&:has([role=checkbox])]:pr-0 [&>[role=checkbox]]:translate-y-[2px]", aligns[align], className)}
      {...props}
    />
  );
}

function TableCaption({ className, ...props }: React.ComponentProps<"caption">) {
  return <caption data-slot="table-caption" className={cn("mt-4 text-sm text-muted-foreground", className)} {...props} />;
}

type TableSortHeaderProps = TableHeadProps & {
  sortKey: string;
  currentSort: { key: string; direction: "asc" | "desc" } | null;
  onSortChange: (key: string, direction: "asc" | "desc") => void;
};

function TableSortHeader({ sortKey, currentSort, onSortChange, children, className, align = "left", ...props }: TableSortHeaderProps) {
  const active = currentSort?.key === sortKey;
  const direction = active ? currentSort?.direction : undefined;
  return (
    <TableHead
      align={align}
      className={cn("p-0", className)}
      aria-sort={active ? (direction === "asc" ? "ascending" : "descending") : undefined}
      {...props}
    >
      <button
        type="button"
        onClick={() => onSortChange(sortKey, active && direction === "asc" ? "desc" : "asc")}
        className={cn(
          "inline-flex h-10 w-full items-center gap-1.5 rounded-md px-2 outline-none",
          align === "right" && "flex-row-reverse",
          align === "center" && "justify-center",
          "transition-[color,box-shadow] hover:bg-(--accent) hover:text-(--accent-foreground)",
          "focus-visible:ring-[3px] focus-visible:ring-ring/50",
        )}
      >
        {children}
        {direction === "asc" ? (
          <ArrowUpIcon className="size-3.5" aria-hidden />
        ) : direction === "desc" ? (
          <ArrowDownIcon className="size-3.5" aria-hidden />
        ) : (
          <ArrowUpDownIcon className="size-3.5 opacity-40" aria-hidden />
        )}
      </button>
    </TableHead>
  );
}

export {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
  TableSortHeader,
  type TableCellAlign,
  type TableCellProps,
  type TableHeadProps,
  type TableSortHeaderProps,
};
