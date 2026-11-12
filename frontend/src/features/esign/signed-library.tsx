"use client";

import { useState } from "react";
import { Download, FileText, Pencil, Search } from "lucide-react";
import { Alert, Button, Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, Skeleton } from "@gerege-systems/ui";
import { keepTypedInput } from "@/shared/dialog";
import { esign, saveBlob, type SignedDocument } from "@/features/esign/api";
import { useResource } from "@/shared/hooks/use-resource";
import { useSay } from "@/shared/landing-kit";

/** The signed PDFs as a list: name, who and where, when; each downloadable. */
export function SignedLibrary() {
  const say = useSay();
  const docs = useResource(() => esign.library(), { initial: [] as SignedDocument[] });
  const [query, setQuery] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  const needle = query.trim().toLowerCase();
  const shown = docs.data.filter(
    (d) => !needle || `${d.file_name} ${d.note} ${d.signer_name ?? ""} ${d.workspace}`.toLowerCase().includes(needle),
  );

  async function fetchPDF(d: SignedDocument) {
    setBusy(d.session_id);
    setFailed(false);
    try {
      await saveBlob(await esign.libraryPDF(d.session_id), d.file_name.replace(/\.pdf$/i, "") + "-signed.pdf");
    } catch {
      setFailed(true);
    } finally {
      setBusy(null);
    }
  }

  // The row whose description is being written, and what it says so far.
  const [editing, setEditing] = useState<{ id: string; text: string } | null>(null);
  async function saveNote() {
    if (!editing) return;
    const { id, text } = editing;
    setEditing(null);
    try {
      const { note } = await esign.setNote(id, text);
      docs.setData((list) => list.map((d) => (d.session_id === id ? { ...d, note } : d)));
    } catch {
      setFailed(true);
    }
  }

  if (docs.loading) return <Skeleton variant="card" className="h-48" />;
  return (
    <div className="flex flex-col gap-3">
      <label className="flex h-12 items-center gap-2.5 rounded-full border border-line bg-surface px-4 text-muted sm:max-w-sm">
        <Search className="size-[18px] shrink-0" aria-hidden />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={say("Баримт хайх", "Search documents")}
          aria-label={say("Баримт хайх", "Search documents")}
          className="min-w-0 flex-1 border-0 bg-transparent text-[15px] text-foreground outline-none"
        />
      </label>
      {docs.failed || failed ? <Alert variant="danger">{say("Баримтыг ачаалж чадсангүй", "Could not load the documents")}</Alert> : null}
      <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-surface">
        {shown.length === 0 ? (
          <li className="p-6 text-center text-sm text-muted">
            {needle ? say("Олдсонгүй.", "Nothing found.") : say("Гарын үсэг зурсан баримт одоогоор алга.", "No signed documents yet.")}
          </li>
        ) : (
          shown.map((d) => (
            <li key={d.session_id} className="flex flex-wrap items-center gap-3 px-4 py-3.5">
              <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent">
                <FileText className="size-5" aria-hidden />
              </span>
              <span className="min-w-0 shrink-0 basis-[22rem] max-sm:flex-1 max-sm:basis-48">
                <span className="block truncate text-sm font-semibold text-foreground">{d.file_name}</span>
                <span className="block truncate text-xs text-muted">
                  {/* The workspace is said only when it is not just the signer's own name (a home). */}
                  {[
                    new Date(d.signed_at).toLocaleString(),
                    d.signer_name,
                    d.on_behalf_of || (d.workspace !== d.signer_name ? d.workspace : ""),
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </span>
              </span>
              {/* The description sits in the row's middle, where there was nothing. */}
              <span className="min-w-0 flex-1 basis-48 text-sm text-foreground max-sm:order-last max-sm:basis-full">
                {d.note ? <span className="line-clamp-2">{d.note}</span> : null}
              </span>
              <Button
                type="button"
                variant="outline"
                leadingIcon={<Pencil />}
                onClick={() => setEditing({ id: d.session_id, text: d.note })}
              >
                {say("Тайлбар", "Description")}
              </Button>
              <Button
                type="button"
                variant="outline"
                loading={busy === d.session_id}
                leadingIcon={<Download />}
                onClick={() => void fetchPDF(d)}
              >
                {say("Татах", "Download")}
              </Button>
            </li>
          ))
        )}
      </ul>

      <Dialog open={!!editing} onOpenChange={(open) => !open && setEditing(null)}>
        <DialogContent {...keepTypedInput()}>
          <DialogHeader>
            <DialogTitle>{say("Тайлбар", "Description")}</DialogTitle>
            <DialogDescription>{docs.data.find((d) => d.session_id === editing?.id)?.file_name}</DialogDescription>
          </DialogHeader>
          <form
            className="mt-4 flex flex-col gap-4"
            onSubmit={(e) => {
              e.preventDefault();
              void saveNote();
            }}
          >
            <textarea
              autoFocus
              rows={4}
              maxLength={500}
              value={editing?.text ?? ""}
              onChange={(e) => setEditing((cur) => cur && { ...cur, text: e.target.value })}
              placeholder={say("Энэ баримт юуны тухай вэ…", "What is this document about…")}
              aria-label={say("Тайлбар", "Description")}
              className="w-full resize-y rounded-xl border border-line bg-surface p-3 text-sm text-foreground outline-none focus:border-accent"
            />
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setEditing(null)}>
                {say("Болих", "Cancel")}
              </Button>
              <Button type="submit">{say("Хадгалах", "Save")}</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
