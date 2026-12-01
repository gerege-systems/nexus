"use client";

import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { Tabs as TabsPrimitive } from "radix-ui";

import { cn } from "@/lib/utils";

// shadcn/ui new-york-v4 `tabs`, with upstream's class strings. Difference the code relies on: TabsList
// `variant` underline (default; upstream's `line`) | pills (upstream's `default`) and `size` sm | md | lg; the
// triggers follow the list's variant.
const TabsVariantContext = React.createContext<"underline" | "pills">("underline");

function Tabs(props: React.ComponentProps<typeof TabsPrimitive.Root>) {
  return <TabsPrimitive.Root data-slot="tabs" {...props} />;
}

const tabsListVariants = cva("group/tabs-list inline-flex items-center text-muted-foreground", {
  variants: {
    variant: {
      // upstream `line`: a hairline under the row, the current tab underlined in the text colour.
      underline: "w-full justify-start gap-4 rounded-none border-b",
      // upstream `default`: the muted track with the current tab raised on it.
      pills: "w-fit justify-center rounded-lg bg-muted p-[3px]",
    },
    size: {
      sm: "h-8",
      md: "h-9",
      lg: "h-10",
    },
  },
  defaultVariants: { variant: "underline", size: "md" },
});

type TabsListProps = React.ComponentProps<typeof TabsPrimitive.List> & VariantProps<typeof tabsListVariants>;

function TabsList({ className, variant = "underline", size, ...props }: TabsListProps) {
  return (
    <TabsVariantContext.Provider value={variant ?? "underline"}>
      <TabsPrimitive.List
        data-slot="tabs-list"
        data-variant={variant}
        className={cn(tabsListVariants({ variant, size }), className)}
        {...props}
      />
    </TabsVariantContext.Provider>
  );
}

function TabsTrigger({ className, ...props }: React.ComponentProps<typeof TabsPrimitive.Trigger>) {
  const variant = React.useContext(TabsVariantContext);
  return (
    <TabsPrimitive.Trigger
      data-slot="tabs-trigger"
      data-variant={variant}
      className={cn(
        // shadcn's `tabs-trigger`.
        "relative inline-flex items-center justify-center gap-1.5 rounded-md border border-transparent px-2 py-1 text-sm font-medium whitespace-nowrap",
        "text-foreground/60 transition-all hover:text-foreground dark:text-muted-foreground dark:hover:text-foreground",
        "focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-1 focus-visible:outline-ring",
        "disabled:pointer-events-none disabled:opacity-50",
        "[&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
        // underline (upstream `line`): no fill; a 2px rule in the text colour under the current tab.
        "data-[variant=underline]:h-full data-[variant=underline]:rounded-none data-[variant=underline]:px-1",
        "data-[variant=underline]:data-[state=active]:text-foreground",
        "after:absolute after:inset-x-0 after:-bottom-px after:h-0.5 after:bg-foreground after:opacity-0 after:transition-opacity",
        "data-[variant=underline]:data-[state=active]:after:opacity-100",
        // pills (upstream `default`): the current tab raised on the track.
        "data-[variant=pills]:h-[calc(100%-1px)] data-[variant=pills]:flex-1",
        "data-[variant=pills]:data-[state=active]:bg-background data-[variant=pills]:data-[state=active]:text-foreground data-[variant=pills]:data-[state=active]:shadow-sm",
        "dark:data-[variant=pills]:data-[state=active]:border-input dark:data-[variant=pills]:data-[state=active]:bg-input/30 dark:data-[variant=pills]:data-[state=active]:text-foreground",
        className,
      )}
      {...props}
    />
  );
}

function TabsContent({ className, ...props }: React.ComponentProps<typeof TabsPrimitive.Content>) {
  return (
    <TabsPrimitive.Content
      data-slot="tabs-content"
      className={cn("mt-4 flex-1 outline-none", "focus-visible:ring-[3px] focus-visible:ring-ring/50", className)}
      {...props}
    />
  );
}

export { Tabs, TabsContent, TabsList, TabsTrigger, tabsListVariants, type TabsListProps };
