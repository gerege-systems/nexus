/**
 * The theme, decided before the first frame is drawn.
 *
 * ThemeProvider cannot do this: it runs after hydration, so a reader who has
 * chosen dark used to get a full white page first and the dark one a moment
 * later. This file is loaded synchronously from the document head, so the
 * class is on <html> before anything is painted.
 *
 * It is a file rather than an inline script so no `script-src 'unsafe-inline'`
 * has to be opened for it — the backend already serves `script-src 'self'`,
 * and the front door should be able to adopt the same policy without this
 * being the reason it cannot.
 *
 * It reads exactly what lib/theme.tsx writes (one JSON blob under
 * `gerege_theme`) and sets exactly what globals.css reads. Nothing else: if it
 * throws, the page still renders, in light.
 */
(function () {
  try {
    var saved = JSON.parse(localStorage.getItem("gerege_theme") || "null") || {};
    var mode = saved.mode === "light" || saved.mode === "dark" ? saved.mode : "system";
    var dark =
      mode === "dark" ||
      (mode === "system" && matchMedia("(prefers-color-scheme: dark)").matches);
    var root = document.documentElement;
    if (dark) root.classList.add("dark");
    // The two that are not light/dark but do change the first paint: the
    // accent repaints every surface, and density sets the root font size.
    // Only a chosen accent is written: without one the deployment's own
    // theme (app/layout.tsx, BRAND_THEME_*) is what the page keeps.
    if (saved.accent && saved.accentChosen) root.dataset.accent = saved.accent;
    root.dataset.density = saved.density || "comfortable";
    // The work area's background (globals.css, [data-work-area]).
    root.dataset.canvas = saved.canvas === "white" ? "white" : "grey";
    // The dashboard design's own stylesheet (app/v2.css, lib/theme.tsx).
    // The desktop app opens in the «Work» design until somebody picks another (lib/theme.tsx).
    var dashboard = saved.dashboard || (/(^|\s)GeregeShell\/desktop(\s|$)/.test(navigator.userAgent) ? "v3" : "classic");
    if (dashboard === "v2" || dashboard === "v3") root.dataset.dashboard = "v2";
    // The appearance screen's look (lib/theme.tsx applyLook — keep in step).
    var look = saved.look;
    if (look) {
      ["fs", "font", "hw", "lh", "shape", "btn", "btnSize", "input", "inShape", "card", "edge", "tabs", "menuW", "menuIcon", "railLabel", "stroke", "contrast", "links", "focus", "motion"]
        .forEach(function (key) { if (look[key]) root.dataset[key] = look[key]; });
      root.dataset.density = look.density === "tight" ? "compact" : look.density === "loose" ? "loose" : "comfortable";
      var accents = { blue: ["#2f4fe0", "#eef3ff", "#2440c4"], violet: ["#6a4bd6", "#f4f0fe", "#5b3fc4"], teal: ["#0f9e8a", "#eaf8f4", "#0b7a6b"],
        sky: ["#1f8fd6", "#eaf5fd", "#146fa8"], amber: ["#e58a00", "#fff4e0", "#9a5a00"], coral: ["#d4442f", "#fdf0ed", "#b23a26"] };
      var a = accents[look.accent] || accents.blue;
      if (!dark) {
        var vars = { "--shell-rail": look.rail, "--shell-side": look.side, "--shell-head": look.head, "--background": look.work, "--card": look.cardBg, "--accent": a[0], "--accent-subtle": a[1], "--accent-subtle-foreground": a[2] };
        for (var name in vars) if (vars[name]) root.style.setProperty(name, vars[name]);
      } else if (look.accent && look.accent !== "blue") root.style.setProperty("--accent", a[0]);
    }
    // Native form controls, scrollbars and <select> popups follow this, not
    // the class — without it dark mode keeps a white scrollbar.
    root.style.colorScheme = dark ? "dark" : "light";
  } catch {
    /* localStorage can be unavailable (private mode, blocked cookies). Light. */
  }
})();
