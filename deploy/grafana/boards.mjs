#!/usr/bin/env node
/*
 * The users' dashboards, as code: `node deploy/grafana/boards.mjs` writes dashboards/*.json from the table below.
 *
 * One set for every workspace: whose figures a dashboard shows is decided by the API from the signed-in person's
 * token, never here. A dashboard is one group of questions; a new figure is a line in an existing one. Its tags are
 * what the app's card reads (backend/internal/workspace/monitor/cards.go): scope:…, stat:<n>:<series>, order:<n>.
 * Titles and questions are shown as they are, in the app and here.
 *
 * A distribution adds its own boards to its copy of this table, over series its own API answers.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const DS = { type: "yesoreyeram-infinity-datasource", uid: "api" };
const OUT = join(dirname(fileURLToPath(import.meta.url)), "dashboards");

// uid, title, the question it answers, scopes, order, [[series, unit of its line — null: a figure with no line]]
const BOARDS = [
  ["organisation", "Байгууллагын тойм", "Хүмүүс идэвхтэй ажиллаж байна уу?", ["org"], 1,
    [["members", "none"], ["active_people", "none"], ["actions", "none"], ["apps", "none"]]],
  ["access", "Хандалт ба эрх", "Хэн орж ирж байна, эрх хүрэх үү?", ["org"], 2,
    [["sign_ins", "none"], ["join_requests", "none"], ["seats", null]]],
  ["me", "Миний тойм", "Би энд юу хийсэн бэ?", ["me"], 3,
    [["me_actions", "none"], ["me_sign_ins", "none"], ["me_sessions", null]]],
];

const SCOPES = { me: "Миний", org: "Байгууллага" };
const RANGES = { "24h": "24 цаг", "7d": "7 хоног", "30d": "30 хоног" };
// The app's own tones: green, yellow, red.
const TONES = { ok: "#0F5C45", warn: "#F2B705", bad: "#B42318" };

/** One question to the platform's API. The path is under the data source's own address; scope and range are the
 *  dashboard's two variables. */
const target = (url, columns, format = "table") => ({
  refId: "A", datasource: DS, type: "json", source: "url", format, parser: "backend", url,
  url_options: { method: "GET", data: "" }, root_selector: "",
  columns: columns.map(([selector, type]) => ({ selector, text: selector, type })),
});

const choice = (name, label, options, current) => ({
  name, label, type: "custom", hide: 0, includeAll: false, multi: false,
  query: Object.entries(options).map(([k, v]) => `${v} : ${k}`).join(","),
  options: Object.entries(options).map(([k, v]) => ({ text: v, value: k, selected: k === current })),
  current: { text: options[current], value: current, selected: true },
});

const named = (value) => ({ id: "displayName", value });

function board([uid, title, question, scopes, order, series]) {
  const names = series.map(([s]) => s).join(",");
  const query = "range=${range}&scope=${scope}";
  const panels = [
    // Whose figures these are: the workspace the person's token names — so nobody reads one organisation's
    // dashboard believing it is another's.
    {
      id: 1, type: "stat", title: "", gridPos: { h: 3, w: 24, x: 0, y: 0 }, datasource: DS,
      targets: [target("/whoami", [["workspace", "string"]])],
      options: { reduceOptions: { values: true, calcs: [], fields: "/^workspace$/" }, colorMode: "none",
        graphMode: "none", textMode: "value", justifyMode: "center" },
      fieldConfig: { defaults: {}, overrides: [] },
    },
    // The card's own figures, as the app shows them: the same series, the same tones.
    {
      id: 2, type: "table", title: "Одоо", gridPos: { h: 6, w: 24, x: 0, y: 3 }, datasource: DS,
      targets: [target(`/stats?names=${names}&${query}`,
        [["label", "string"], ["value", "number"], ["unit", "string"], ["note", "string"], ["tone", "string"]])],
      options: { showHeader: true, cellHeight: "md" },
      fieldConfig: { defaults: { custom: { align: "left" } }, overrides: [
        { matcher: { id: "byName", options: "label" }, properties: [named("Үзүүлэлт")] },
        { matcher: { id: "byName", options: "value" }, properties: [named("Утга"), { id: "unit", value: "locale" }] },
        { matcher: { id: "byName", options: "unit" }, properties: [named("Нэгж")] },
        { matcher: { id: "byName", options: "note" }, properties: [named("Тайлбар")] },
        { matcher: { id: "byName", options: "tone" }, properties: [
          named("Төлөв"), { id: "custom.cellOptions", value: { type: "color-background", mode: "basic" } },
          { id: "mappings", value: [{ type: "value", options: {
            ok: { text: "Хэвийн", color: TONES.ok, index: 0 },
            warn: { text: "Анхаар", color: TONES.warn, index: 1 },
            bad: { text: "Асуудалтай", color: TONES.bad, index: 2 } } }] }] }] },
    },
  ];
  series.filter(([, unit]) => unit).forEach(([name, unit], i) =>
    panels.push({
      id: 10 + i, type: "timeseries", title: "", datasource: DS,
      gridPos: { h: 8, w: 12, x: 12 * (i % 2), y: 9 + 8 * Math.floor(i / 2) },
      targets: [target(`/points?names=${name}&${query}`, [["time", "timestamp_epoch"], ["name", "string"], ["value", "number"]], "timeseries")],
      options: { legend: { displayMode: "list", placement: "bottom" }, tooltip: { mode: "single" } },
      fieldConfig: { defaults: { unit, min: 0, color: { mode: "fixed", fixedColor: TONES.ok },
        custom: { drawStyle: "bars", fillOpacity: 70, lineWidth: 0, barAlignment: 0 } }, overrides: [] },
    }));
  return {
    uid, title, description: question, schemaVersion: 39, editable: false, graphTooltip: 0,
    tags: [...scopes.map((s) => `scope:${s}`), ...series.map(([s], i) => `stat:${i + 1}:${s}`), `order:${order}`],
    // The window is the «range» variable — one of three named windows, as in the app — not a free time picker.
    time: { from: "now-30d", to: "now" }, timepicker: { hidden: true }, refresh: "1m",
    templating: { list: [
      choice("scope", "Хүрээ", Object.fromEntries(scopes.map((k) => [k, SCOPES[k]])), scopes.at(-1)),
      choice("range", "Хугацаа", RANGES, "24h")] },
    panels,
  };
}

// The first page a person lands on when they come by Grafana's own address: nothing of anybody's — the list.
const HOME = {
  uid: "home", title: "Мониторинг", schemaVersion: 39, editable: false, tags: [], timepicker: { hidden: true },
  panels: [{ id: 1, type: "dashlist", title: "Самбарууд", gridPos: { h: 12, w: 24, x: 0, y: 0 },
    options: { showSearch: true, showHeadings: false, showStarred: false, showRecentlyViewed: false,
      folderUID: "monitor", query: "", tags: [], maxItems: 20 } }],
};

mkdirSync(OUT, { recursive: true });
const write = (name, value) => writeFileSync(join(OUT, `${name}.json`), JSON.stringify(value, null, 2) + "\n");
for (const b of BOARDS) write(b[0], board(b));
write("home", HOME);
console.log(`wrote ${BOARDS.length + 1} dashboards to ${OUT}`);
