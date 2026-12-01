"use client";

import * as React from "react";
import { Slot } from "radix-ui";

import { cn } from "@/lib/utils";
import { uiStrings } from "@/components/ui/strings";

// Not in shadcn (its nearest is `navigation-menu`); the top bar kept with the former gerege-ui library's API:
// TopNav `logo`, `nav`, `search`, `actions`, `navLabel`; TopNavLink `href`, `active`, `asChild`.
type TopNavProps = React.ComponentProps<"header"> & {
  logo: React.ReactNode;
  nav?: React.ReactNode;
  search?: React.ReactNode;
  actions?: React.ReactNode;
  navLabel?: string;
};

function TopNav({ logo, nav, search, actions, navLabel, className, ...props }: TopNavProps) {
  return (
    <header
      data-slot="top-nav"
      className={cn(
        "sticky top-0 z-[var(--z-sticky)] flex h-14 w-full items-center gap-4",
        // From lg up a fixed three-column track keeps the search in place whatever the logo slot holds.
        search && "lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,28rem)_minmax(0,1fr)]",
        "border-b bg-background px-4",
        className,
      )}
      {...props}
    >
      <div className="flex min-w-0 items-center gap-6">
        {logo}
        {nav && (
          <nav aria-label={navLabel ?? uiStrings.topNav.label} className="hidden items-center gap-1 md:flex">
            {nav}
          </nav>
        )}
      </div>
      {search && <div className="mx-auto w-full max-w-md flex-1 lg:flex-none">{search}</div>}
      {actions && <div className="ml-auto flex shrink-0 items-center gap-2">{actions}</div>}
    </header>
  );
}

type TopNavLinkProps = React.ComponentProps<"a"> & { active?: boolean; asChild?: boolean };

function TopNavLink({ href, active, asChild, className, ...props }: TopNavLinkProps) {
  const Comp: React.ElementType = asChild ? Slot.Root : "a";
  return (
    <Comp
      href={href}
      aria-current={active ? "page" : undefined}
      className={cn(
        // shadcn's `navigation-menu` trigger.
        "inline-flex h-9 w-max items-center justify-center rounded-md px-4 py-2 text-sm font-medium transition-[color,box-shadow] outline-none",
        "hover:bg-(--accent) hover:text-(--accent-foreground) focus-visible:ring-[3px] focus-visible:ring-ring/50",
        active ? "bg-(--accent)/50 text-(--accent-foreground)" : "bg-background",
        className,
      )}
      {...props}
    />
  );
}

export { TopNav, TopNavLink, type TopNavLinkProps, type TopNavProps };
