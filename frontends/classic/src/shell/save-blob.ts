import { hasCapability, invokeShell, SHELL_CAPABILITIES, SHELL_METHODS } from "./shell";

/** The largest file a shell's `fs.saveAs` takes, decoded (docs/SHELL_CONTRACT.md §5). */
export const SHELL_SAVE_MAX_BYTES = 15 * 1024 * 1024;

/** What every shell answers when the person closes its save dialog (docs/SHELL_CONTRACT.md §5). */
const CANCELLED = "Cancelled";

/** The person is choosing where the file goes: the bridge's default 20 s would give up under them. */
const SAVE_TIMEOUT_MS = 10 * 60_000;

/**
 * Saves a blob under a filename.
 *
 * In a browser: an object URL and a clicked link. Inside an app that click is
 * a navigation the webview cancels (macOS, iOS) or a download nothing handles
 * (Android), so where the shell advertises `fs.save` the bytes go over the
 * bridge to the shell's own save dialog instead.
 *
 * Resolves once the file is handed over, and also when the person closes the
 * shell's dialog — nothing went wrong. Rejects when the shell cannot take the
 * file (over 15 MB) or fails to write it: the link would be dropped there, so
 * there is nothing to fall back to, and a caller that awaits shows its error.
 */
export async function saveBlob(blob: Blob, fileName: string): Promise<void> {
  if (!hasCapability(SHELL_CAPABILITIES.FS_SAVE)) {
    saveWithLink(blob, fileName);
    return;
  }
  if (blob.size > SHELL_SAVE_MAX_BYTES) throw new Error("The file is larger than the app can save (15 MB)");
  const saved = await invokeShell(SHELL_METHODS.FS_SAVE_AS, { filename: fileName, base64: await toBase64(blob) }, SAVE_TIMEOUT_MS);
  if (saved.ok) return;
  if (saved.reason === "error" && saved.error?.message === CANCELLED) return;
  throw saved.error ?? new Error(`The app did not save the file (${saved.reason})`);
}

/** The browser's way, without leaking the object URL. */
function saveWithLink(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

function toBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(reader.error ?? new Error("The file could not be read"));
    reader.onload = () => {
      // `data:<type>;base64,<bytes>` — an empty blob may come back without the comma.
      const dataUrl = String(reader.result);
      const comma = dataUrl.indexOf(",");
      resolve(comma < 0 ? "" : dataUrl.slice(comma + 1));
    };
    reader.readAsDataURL(blob);
  });
}
