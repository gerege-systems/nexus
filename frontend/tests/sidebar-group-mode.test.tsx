/**
 * The panel's menu groups open three ways: open, closed, one at a time.
 *
 * With many apps installed the platform panel carries every app's groups and
 * the menu needs a lot of scrolling. The panel heading now has an
 * always-visible switch: open (the behaviour before it existed), closed (only
 * the current page's group open) and accordion (one group at a time). The
 * choice is kept per browser, and the list the shell stored before modes
 * existed still means what it meant.
 */

import { beforeEach, describe, expect, test, vi } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import {
  chooseGroupMode,
  INITIAL_GROUP_STATE,
  isGroupClosed,
  readGroupState,
  revealGroup,
  setAllGroups,
  toggleGroup,
  type GroupState,
} from "@/shell/group-mode";

const route = vi.hoisted(() => ({ pathname: "/account/dashboard", push: vi.fn() }));
const api = vi.hoisted(() => ({
  getMyUnreadCount: vi.fn(async () => ({ unread: 0 })),
  getTenants: vi.fn(async () => ({ tenants: [], active: "" })),
  getMe: vi.fn(async () => ({ id: "u-1", name: "Батболд", workspace_kind: "none" })),
  getMenus: vi.fn(async () => [
    {
      id: "home",
      app_id: "nexus.platform",
      app_name: "Платформ",
      label: "Миний гэр",
      icon: "boxes",
      order: 10,
      app_order: 1,
      app_icon: "layout-grid",
    },
    {
      id: "home_dash",
      app_id: "nexus.platform",
      app_name: "Платформ",
      parent_id: "home",
      label: "Хянах самбар",
      path: "/account/dashboard",
      icon: "gauge",
      order: 10,
      app_order: 1,
    },
    { id: "work", app_id: "nexus.platform", app_name: "Платформ", label: "Ажил", icon: "briefcase", order: 20, app_order: 1 },
    {
      id: "work_tasks",
      app_id: "nexus.platform",
      app_name: "Платформ",
      parent_id: "work",
      label: "Даалгавар",
      path: "/account/tasks",
      icon: "list",
      order: 10,
      app_order: 1,
    },
    { id: "docs", app_id: "nexus.platform", app_name: "Платформ", label: "Баримт", icon: "file", order: 30, app_order: 1 },
    {
      id: "docs_inbox",
      app_id: "nexus.platform",
      app_name: "Платформ",
      parent_id: "docs",
      label: "Ирсэн",
      path: "/account/inbox",
      icon: "inbox",
      order: 10,
      app_order: 1,
    },
  ]),
}));

vi.mock("@/shared/i18n", () => import("./helpers/i18n"));
vi.mock("next/navigation", () => ({
  usePathname: () => route.pathname,
  useRouter: () => ({ push: route.push, replace: vi.fn(), refresh: vi.fn(), back: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock("@/shared/api/messages", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/shared/api/messages")>()),
  getUnreadMessages: vi.fn(async () => ({ count: 0 })),
}));
vi.mock("@/shell/api", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/shell/api")>()),
  api,
}));
vi.mock("@/shell/shell", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/shell/shell")>()),
  // Inside the native shell the panel is part of the layout at every width,
  // which is where jsdom (no layout, no viewport) can see it.
  useShell: () => ({ shell: null, inShell: true }),
}));

import { TooltipProvider } from "@gerege-systems/ui";
import { ThemeProvider } from "@/shell/theme";
import { resetAccess } from "@/shell/access";
import Layout from "@/shell/layout";

const VISIBLE = ["home", "work", "docs"];
const state = (patch: Partial<GroupState>): GroupState => ({ ...INITIAL_GROUP_STATE, ...patch });
const closedOf = (s: GroupState) => VISIBLE.filter((id) => isGroupClosed(s, id));

describe("group rules", () => {
  test("open mode is the old behaviour: shut by hand stays shut, navigation reopens nothing", () => {
    let s = toggleGroup(INITIAL_GROUP_STATE, "work", VISIBLE);
    expect(closedOf(s)).toEqual(["work"]);
    s = revealGroup(s, "work", VISIBLE);
    expect(closedOf(s)).toEqual(["work"]);
    // a group nobody has touched (a new app) arrives open
    expect(isGroupClosed(s, "new-app")).toBe(false);
  });

  test("closed mode keeps only the current page's group open; new groups arrive shut", () => {
    let s = chooseGroupMode(INITIAL_GROUP_STATE, "closed", VISIBLE, "home");
    expect(closedOf(s)).toEqual(["work", "docs"]);
    s = toggleGroup(s, "docs", VISIBLE);
    expect(closedOf(s)).toEqual(["work"]);
    s = revealGroup(s, "work", VISIBLE);
    expect(closedOf(s)).toEqual([]);
    expect(isGroupClosed(s, "new-app")).toBe(true);
  });

  test("accordion opens one group of the panel at a time and follows the page", () => {
    let s = chooseGroupMode(INITIAL_GROUP_STATE, "accordion", VISIBLE, "home");
    expect(closedOf(s)).toEqual(["work", "docs"]);
    s = toggleGroup(s, "docs", VISIBLE);
    expect(closedOf(s)).toEqual(["home", "work"]);
    s = revealGroup(s, "work", VISIBLE);
    expect(closedOf(s)).toEqual(["home", "docs"]);
    // another panel's open group is not this panel's accordion
    s = toggleGroup(state({ mode: "accordion", opened: ["other-app"] }), "home", VISIBLE);
    expect(s.opened).toEqual(["other-app", "home"]);
  });

  test("choosing the current mode again lays the groups out afresh", () => {
    const shut = state({ closed: ["work", "docs"] });
    expect(closedOf(chooseGroupMode(shut, "open", VISIBLE))).toEqual([]);
    const opened = state({ mode: "closed", opened: ["home", "work", "docs"] });
    expect(closedOf(chooseGroupMode(opened, "closed", VISIBLE, "docs"))).toEqual(["home", "work"]);
  });

  test("expand-all and collapse-all act on the groups on screen only; an accordion only folds", () => {
    const s = state({ closed: ["elsewhere"] });
    expect(setAllGroups(s, VISIBLE, false).closed).toEqual(["elsewhere", ...VISIBLE]);
    expect(setAllGroups(state({ closed: ["elsewhere", "work"] }), VISIBLE, true).closed).toEqual(["elsewhere"]);
    const acc = state({ mode: "accordion", opened: ["home"] });
    expect(setAllGroups(acc, VISIBLE, true)).toBe(acc);
    expect(closedOf(setAllGroups(acc, VISIBLE, false))).toEqual(VISIBLE);
  });

  test("unreadable storage is the default; the pre-mode list keeps its meaning", () => {
    const store = (entries: Record<string, string>) => ({ getItem: (k: string) => entries[k] ?? null });
    expect(
      readGroupState(store({ gerege_sidebar_groups: "{bad", gerege_sidebar_groups_mode: '"weird"' }), "gerege_sidebar_groups"),
    ).toEqual(INITIAL_GROUP_STATE);
    expect(readGroupState(store({ gerege_sidebar_groups: '["work", 3, "work"]' }), "gerege_sidebar_groups")).toEqual(
      state({ closed: ["work"] }),
    );
  });
});

beforeEach(() => {
  resetAccess();
  localStorage.clear();
  localStorage.setItem("gerege_app_rail", "true"); // the rail shown: these are the app's own panel
  route.pathname = "/account/dashboard";
  // jsdom lays nothing out and has no scrollTo on elements.
  Element.prototype.scrollTo ??= () => {};
  // Wide enough that the menu button folds the panel instead of opening a drawer.
  window.matchMedia = (query: string) =>
    ({
      matches: query.includes("1024"),
      media: query,
      onchange: null,
      addListener: () => {},
      removeListener: () => {},
      addEventListener: () => {},
      removeEventListener: () => {},
      dispatchEvent: () => false,
    }) as MediaQueryList;
});

function renderShell() {
  return render(
    <ThemeProvider>
      <TooltipProvider>
        <Layout>
          <p>дэлгэцийн агуулга</p>
        </Layout>
      </TooltipProvider>
    </ThemeProvider>,
  );
}

const groupButton = (name: string) => screen.getByRole("button", { name });
const expanded = (name: string) => groupButton(name).getAttribute("aria-expanded");

test("the switch is on screen, and closed then accordion change which groups are open", async () => {
  const user = userEvent.setup();
  renderShell();
  const modes = await screen.findByRole("group", { name: "web.menu_mode.label" });
  expect((within(modes).getByRole("radio", { name: "web.menu_mode.open" }) as HTMLInputElement).checked).toBe(true);
  for (const g of ["Миний гэр", "Ажил", "Баримт"]) expect(expanded(g)).toBe("true");

  await user.click(within(modes).getByRole("radio", { name: "web.menu_mode.closed" }));
  await waitFor(() => expect(expanded("Ажил")).toBe("false"));
  expect(expanded("Баримт")).toBe("false");
  // the current page's group stays open
  expect(expanded("Миний гэр")).toBe("true");
  expect(localStorage.getItem("gerege_sidebar_groups_mode")).toBe('"closed"');

  await user.click(groupButton("Баримт"));
  expect(expanded("Баримт")).toBe("true");
  expect(expanded("Миний гэр")).toBe("true");

  await user.click(within(modes).getByRole("radio", { name: "web.menu_mode.accordion" }));
  await waitFor(() => expect(expanded("Баримт")).toBe("false"));
  expect(expanded("Миний гэр")).toBe("true");
  await user.click(groupButton("Ажил"));
  expect(expanded("Ажил")).toBe("true");
  expect(expanded("Миний гэр")).toBe("false");
});

test("a list of shut groups stored before the modes existed is still honoured", async () => {
  localStorage.setItem("gerege_sidebar_groups", JSON.stringify(["work"]));
  renderShell();
  await screen.findByRole("group", { name: "web.menu_mode.label" });
  await waitFor(() => expect(expanded("Ажил")).toBe("false"));
  expect(expanded("Миний гэр")).toBe("true");
  expect(expanded("Баримт")).toBe("true");
});

test("in closed mode a page in a shut group opens that group", async () => {
  localStorage.setItem("gerege_sidebar_groups_mode", JSON.stringify("closed"));
  route.pathname = "/account/inbox";
  renderShell();
  await screen.findByRole("group", { name: "web.menu_mode.label" });
  await waitFor(() => expect(expanded("Баримт")).toBe("true"));
  expect(expanded("Миний гэр")).toBe("false");
  expect(expanded("Ажил")).toBe("false");
});

describe("a menu that fits is always open", () => {
  // jsdom lays nothing out: give the panel and the folded lists their sizes,
  // and a ResizeObserver that measures once.
  function layout({ panel, content, hiddenPerList }: { panel: number; content: number; hiddenPerList: number }) {
    const restore: (() => void)[] = [];
    const size = (prop: "clientHeight" | "scrollHeight", get: (el: HTMLElement) => number) => {
      const before = Object.getOwnPropertyDescriptor(Element.prototype, prop)!;
      Object.defineProperty(Element.prototype, prop, {
        configurable: true,
        get() {
          return get(this);
        },
      });
      restore.push(() => Object.defineProperty(Element.prototype, prop, before));
    };
    const isList = (el: HTMLElement) => el.tagName === "UL" && el.parentElement?.hasAttribute("data-collapsed");
    const isScroller = (el: HTMLElement) => el.dataset.testScroller === "1";
    size("clientHeight", (el) => (isScroller(el) ? panel : 0));
    // As a browser does: a scroller's scrollHeight is never below its own height.
    size("scrollHeight", (el) => (isScroller(el) ? Math.max(panel, content) : isList(el) ? hiddenPerList : 0));
    const rect = Element.prototype.getBoundingClientRect;
    Element.prototype.getBoundingClientRect = function (this: Element) {
      const bottom = isScroller(this as HTMLElement) ? panel : this.parentElement && isScroller(this.parentElement) ? content : 0;
      return { top: 0, bottom, left: 0, right: 0, width: 0, height: bottom, x: 0, y: 0, toJSON() {} } as DOMRect;
    };
    restore.push(() => (Element.prototype.getBoundingClientRect = rect));
    const RO = globalThis.ResizeObserver;
    globalThis.ResizeObserver = class {
      constructor(private cb: () => void) {}
      observe() {}
      disconnect() {}
    } as unknown as typeof ResizeObserver;
    restore.push(() => (globalThis.ResizeObserver = RO));
    return () => restore.forEach((undo) => undo());
  }

  async function renderFits(sizes: { panel: number; content: number; hiddenPerList: number }) {
    const undo = layout(sizes);
    const { MenuFits } = await import("@/shell/menu-fits");
    const { MenuGroup } = await import("@/shell/shell-parts");
    const seen: boolean[] = [];
    render(
      <div data-test-scroller="1" style={{ overflowY: "auto" }}>
        <MenuFits onChange={(fits) => seen.push(fits)}>
          <MenuGroup id="a" title="A" closed onToggle={() => {}}>
            <li>a</li>
          </MenuGroup>
          <MenuGroup id="b" title="B" closed onToggle={() => {}}>
            <li>b</li>
          </MenuGroup>
        </MenuFits>
      </div>,
    );
    undo();
    return seen;
  }

  test("everything open still fits the panel: reported as fitting", async () => {
    expect(await renderFits({ panel: 800, content: 300, hiddenPerList: 200 })).toEqual([true]);
  });

  test("open, it would overflow: not fitting, so the mode applies", async () => {
    expect(await renderFits({ panel: 800, content: 300, hiddenPerList: 300 })).toEqual([false]);
  });
});
