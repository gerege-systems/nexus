"use client";

import * as React from "react";
import { ChevronDownIcon, ChevronsLeftIcon, ChevronsRightIcon } from "lucide-react";
import { Slot } from "radix-ui";

import { cn } from "@/lib/utils";
import { uiStrings } from "@/components/ui/strings";
import { Tooltip, TooltipProvider } from "@/components/ui/tooltip";

// NOT shadcn's `sidebar` block (SidebarProvider/SidebarMenu…): this is the collapsible rail the
// shell uses, kept with the former gerege-ui library's API — Sidebar (`header`, `footer`, `collapsed`,
// `defaultCollapsed`, `onCollapsedChange`), SidebarSection (`label`), SidebarItem (`icon`, `active`,
// `trailing`, `sub`, `tooltip`, `asChild`, or `href` for an <a>), SidebarGroup (`icon`, `label`,
// `open`, `defaultOpen`, `onOpenChange`) and useSidebar(). If shadcn's sidebar is adopted later it
// replaces this file. Drawn in shadcn's sidebar language: the `--sidebar*` colours, `sidebar-accent` rows,
// `sidebar-ring` focus.
const SidebarContext = React.createContext<{ collapsed: boolean }>({ collapsed: false });

function useSidebar() {
  return React.useContext(SidebarContext);
}

type SidebarProps = React.ComponentProps<"nav"> & {
  defaultCollapsed?: boolean;
  collapsed?: boolean;
  onCollapsedChange?: (next: boolean) => void;
  header?: React.ReactNode;
  footer?: React.ReactNode;
};

function Sidebar({
  defaultCollapsed = false,
  collapsed: collapsedProp,
  onCollapsedChange,
  header,
  footer,
  className,
  children,
  "aria-label": ariaLabel,
  ...props
}: SidebarProps) {
  const [own, setOwn] = React.useState(defaultCollapsed);
  const collapsed = collapsedProp ?? own;
  const setCollapsed = (next: boolean) => {
    if (collapsedProp === undefined) setOwn(next);
    onCollapsedChange?.(next);
  };
  return (
    <SidebarContext.Provider value={{ collapsed }}>
      <nav
        data-slot="sidebar"
        aria-label={ariaLabel ?? uiStrings.sidebar.label}
        className={cn(
          "sticky top-0 hidden h-dvh shrink-0 flex-col gap-2 border-r border-sidebar-border bg-sidebar text-sidebar-foreground md:flex",
          // The rail's own width transitions; no content inside reflows.
          "transition-[width] duration-200 ease-linear motion-reduce:transition-none",
          collapsed ? "w-14" : "w-60",
          className,
        )}
        {...props}
      >
        {header && (
          <div
            className={cn(
              "flex h-14 shrink-0 items-center overflow-hidden border-b border-sidebar-border",
              collapsed ? "justify-center px-2" : "px-3",
            )}
          >
            {header}
          </div>
        )}
        <div className="flex-1 overflow-y-auto py-3">{children}</div>
        {footer && <div className="border-t border-sidebar-border p-2">{footer}</div>}
        <button
          type="button"
          onClick={() => setCollapsed(!collapsed)}
          aria-label={collapsed ? uiStrings.sidebar.expand : uiStrings.sidebar.collapse}
          aria-expanded={!collapsed}
          className={cn(
            "mx-2 mb-2 flex h-8 items-center gap-2 rounded-md px-2 text-sidebar-foreground/70 ring-sidebar-ring outline-hidden",
            "hover:bg-sidebar-accent hover:text-sidebar-accent-foreground focus-visible:ring-2",
          )}
        >
          {collapsed ? <ChevronsRightIcon className="size-4" aria-hidden /> : <ChevronsLeftIcon className="size-4" aria-hidden />}
          {!collapsed && <span className="text-xs font-medium">{uiStrings.sidebar.collapseShort}</span>}
        </button>
      </nav>
    </SidebarContext.Provider>
  );
}

function SidebarSection({ label, className, children, ...props }: React.ComponentProps<"div"> & { label?: React.ReactNode }) {
  const { collapsed } = useSidebar();
  const labelId = React.useId();
  return (
    <div className={cn("mb-3", className)} {...props}>
      {label && (
        // Kept in the DOM (sr-only) while collapsed so the list stays labelled.
        <div
          id={labelId}
          className={cn(
            "mx-2 flex h-8 shrink-0 items-center rounded-md px-2 text-xs font-medium text-sidebar-foreground/70",
            collapsed && "sr-only",
          )}
        >
          {label}
        </div>
      )}
      <ul aria-labelledby={label ? labelId : undefined} className="flex flex-col gap-px">
        {children}
      </ul>
    </div>
  );
}

type SidebarItemBaseProps = {
  icon?: React.ReactNode;
  active?: boolean;
  trailing?: React.ReactNode;
  /** Indented under a group. */
  sub?: boolean;
  /** The tooltip while collapsed; the label's text when not given. */
  tooltip?: React.ReactNode;
  asChild?: boolean;
};

type SidebarItemProps =
  | (SidebarItemBaseProps & React.ComponentProps<"a"> & { href: string })
  | (SidebarItemBaseProps & React.ComponentProps<"button"> & { href?: undefined });

function SidebarItem(allProps: SidebarItemProps) {
  const { icon, active, trailing, sub, tooltip, asChild, className, children, ...props } = allProps;
  const { collapsed } = useSidebar();
  const classes = cn(
    // shadcn's `sidebar-menu-button`.
    "flex h-8 w-full items-center gap-2 overflow-hidden rounded-md p-2 text-left text-sm ring-sidebar-ring outline-hidden transition-[width,height,padding]",
    "hover:bg-sidebar-accent hover:text-sidebar-accent-foreground focus-visible:ring-2 active:bg-sidebar-accent active:text-sidebar-accent-foreground",
    "disabled:pointer-events-none disabled:opacity-50 aria-disabled:pointer-events-none aria-disabled:opacity-50",
    active && "bg-sidebar-accent font-medium text-sidebar-accent-foreground",
    sub && !collapsed && "ml-6",
    collapsed && "justify-center",
    className,
  );
  const child = asChild && React.isValidElement<{ children?: React.ReactNode }>(children) ? children : null;
  const labelNode = child ? child.props.children : children;
  const labelText = typeof labelNode === "string" ? labelNode : undefined;
  const tip = tooltip ?? labelText;
  const withTip = collapsed && !!tip;
  const inner = (
    <>
      {icon && <span className="flex shrink-0 items-center [&_svg]:size-4">{icon}</span>}
      {collapsed ? (
        <span className="sr-only">{labelNode}</span>
      ) : (
        <span className="flex-1 truncate text-left" title={labelText}>
          {labelNode}
        </span>
      )}
      {!collapsed && trailing && <span className="ml-auto">{trailing}</span>}
    </>
  );

  let node: React.ReactNode;
  if (asChild) {
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { href, type, ...rest } = props as React.ComponentProps<"button"> & { href?: string };
    node = (
      <Slot.Root aria-current={active ? "page" : undefined} className={classes} {...(rest as React.HTMLAttributes<HTMLElement>)}>
        {child ? React.cloneElement(child, undefined, inner) : null}
      </Slot.Root>
    );
  } else if (props.href !== undefined) {
    const anchorProps = props as React.ComponentProps<"a">;
    node = (
      <a aria-current={active ? "page" : undefined} className={classes} {...anchorProps}>
        {inner}
      </a>
    );
  } else {
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { href, type, ...rest } = props as React.ComponentProps<"button"> & { href?: undefined };
    node = (
      <button type={type ?? "button"} aria-current={active ? "page" : undefined} className={classes} {...rest}>
        {inner}
      </button>
    );
  }

  return (
    <li className="px-2">
      {withTip ? (
        // Own provider: a collapsed rail must not crash an app that never mounted <TooltipProvider>.
        <TooltipProvider>
          <Tooltip label={tip} side="right">
            {node}
          </Tooltip>
        </TooltipProvider>
      ) : (
        node
      )}
    </li>
  );
}

type SidebarGroupProps = Omit<React.ComponentProps<"li">, "children"> & {
  icon?: React.ReactNode;
  label: React.ReactNode;
  defaultOpen?: boolean;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  children: React.ReactNode;
};

function SidebarGroup({ icon, label, defaultOpen = true, open: openProp, onOpenChange, className, children, ...props }: SidebarGroupProps) {
  const { collapsed } = useSidebar();
  const [own, setOwn] = React.useState(defaultOpen);
  const open = openProp ?? own;
  const listId = React.useId();
  if (collapsed) return <>{children}</>;
  const toggle = () => {
    const next = !open;
    if (openProp === undefined) setOwn(next);
    onOpenChange?.(next);
  };
  return (
    <li className={className} {...props}>
      <button
        type="button"
        onClick={toggle}
        aria-controls={open ? listId : undefined}
        aria-expanded={open}
        className={cn(
          "mx-2 flex h-8 w-[calc(100%-1rem)] items-center gap-2 overflow-hidden rounded-md p-2 text-left text-sm ring-sidebar-ring outline-hidden",
          "hover:bg-sidebar-accent hover:text-sidebar-accent-foreground focus-visible:ring-2",
        )}
      >
        {icon && <span className="flex shrink-0 items-center [&_svg]:size-4">{icon}</span>}
        <span className="flex-1 text-left">{label}</span>
        <ChevronDownIcon className={cn("size-3.5 transition-transform", open && "rotate-180")} aria-hidden />
      </button>
      {open && (
        <ul id={listId} className="flex flex-col gap-px">
          {children}
        </ul>
      )}
    </li>
  );
}

export { Sidebar, SidebarGroup, SidebarItem, SidebarSection, useSidebar, type SidebarGroupProps, type SidebarItemProps, type SidebarProps };
