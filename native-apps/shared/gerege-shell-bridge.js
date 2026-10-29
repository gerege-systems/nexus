/*
 * window.GeregeShell - the one bridge script every native shell injects.
 *
 * docs/SHELL_CONTRACT.md section 2-section 3. This file is the source; `gen-shell.mjs` copies
 * it into Swift, Kotlin and C# as a string constant, and CI fails when a copy
 * is stale. Do not edit the copies.
 *
 * The native side replaces the CONFIG marker below with a JSON object:
 *   { version, platform, formFactor, origin, methods[], events[], capabilities[] }
 * JSON, never string concatenation (section 8.3).
 *
 * Transport is detected once, at document start, before any page script runs,
 * and the reference is captured so a page cannot swap it later:
 *   WKWebView  -> webkit.messageHandlers.geregeShell.postMessage(object)
 *   WebView2   -> chrome.webview.postMessage(object)
 *   Android    -> geregeShellNative.postMessage(JSON string)  (androidx.webkit)
 *
 * The script must stay ASCII and must not contain a dollar sign or three
 * consecutive double quotes: the generator embeds it in raw string literals.
 */
(function () {
  "use strict";
  var config = /*__GEREGE_SHELL_CONFIG__*/ null;
  if (!config || typeof config !== "object") return;
  // Main frame only (section 2). WebView2 and Android run document-start scripts in
  // child frames too, so the native registration alone is not enough.
  if (window.top !== window) return;
  // Only the platform's own origin gets the bridge - not an identity provider
  // page the work area was allowed to navigate to.
  if (window.location.origin !== config.origin) return;
  if (Object.prototype.hasOwnProperty.call(window, "GeregeShell")) return;

  var w = window;
  var transport = null;
  if (w.webkit && w.webkit.messageHandlers && w.webkit.messageHandlers.geregeShell) {
    var handler = w.webkit.messageHandlers.geregeShell;
    transport = function (message) { handler.postMessage(message); };
  } else if (w.chrome && w.chrome.webview && typeof w.chrome.webview.postMessage === "function") {
    var webview = w.chrome.webview;
    var postToWebView = webview.postMessage.bind(webview);
    transport = function (message) { postToWebView(message); };
  } else if (w.geregeShellNative && typeof w.geregeShellNative.postMessage === "function") {
    var port = w.geregeShellNative;
    transport = function (message) { port.postMessage(JSON.stringify(message)); };
  }
  if (!transport) return;

  var methods = config.methods.slice();
  var events = config.events.slice();
  var pending = new Map();
  var listeners = new Map();
  var counter = 0;

  function nextId() {
    counter += 1;
    var random = "";
    if (w.crypto && typeof w.crypto.getRandomValues === "function") {
      var bytes = new Uint32Array(2);
      w.crypto.getRandomValues(bytes);
      random = bytes[0].toString(36) + bytes[1].toString(36);
    }
    return "gs" + counter.toString(36) + "_" + random;
  }

  function invoke(method, params) {
    return new Promise(function (resolve, reject) {
      if (typeof method !== "string" || methods.indexOf(method) === -1) {
        reject(new Error("Unsupported method: " + String(method)));
        return;
      }
      var id = nextId();
      pending.set(id, { resolve: resolve, reject: reject });
      try {
        var body = params && typeof params === "object" ? JSON.parse(JSON.stringify(params)) : {};
        transport({ id: id, method: method, params: body });
      } catch (err) {
        pending.delete(id);
        reject(err instanceof Error ? err : new Error(String(err)));
      }
    });
  }

  // The single native -> web reply entry point (section 8.4). An id is settled once;
  // an unknown or already-settled id is ignored.
  function settle(id, ok, payload) {
    if (typeof id !== "string") return;
    var entry = pending.get(id);
    if (!entry) return;
    pending.delete(id);
    if (ok === true) {
      entry.resolve(payload === undefined ? null : payload);
    } else {
      entry.reject(new Error(typeof payload === "string" && payload ? payload : "Shell call failed"));
    }
  }

  function on(event, callback) {
    if (typeof event !== "string" || typeof callback !== "function") return function () {};
    var set = listeners.get(event);
    if (!set) {
      set = new Set();
      listeners.set(event, set);
    }
    var subscription = { callback: callback };
    set.add(subscription);
    return function () { set.delete(subscription); };
  }

  // The single native -> web event entry point. Only advertised events pass.
  function emit(event, payload) {
    if (typeof event !== "string" || events.indexOf(event) === -1) return;
    var set = listeners.get(event);
    if (!set) return;
    Array.from(set).forEach(function (subscription) {
      try {
        subscription.callback(payload === undefined ? null : payload);
      } catch (err) {
        setTimeout(function () { throw err; }, 0);
      }
    });
  }

  var shell = Object.freeze({
    version: String(config.version),
    platform: String(config.platform),
    formFactor: String(config.formFactor),
    capabilities: Object.freeze(config.capabilities.slice()),
    invoke: invoke,
    on: on
  });

  Object.defineProperty(w, "GeregeShell", { value: shell, enumerable: true, configurable: false, writable: false });
  Object.defineProperty(w, "__geregeShellResolve", { value: settle, enumerable: false, configurable: false, writable: false });
  Object.defineProperty(w, "__geregeShellEmit", { value: emit, enumerable: false, configurable: false, writable: false });
})();
