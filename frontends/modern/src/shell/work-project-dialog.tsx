"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

import React, { useState } from "react";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { api } from "@/shell/api";
import { useI18n } from "@/shared/i18n";
import { keepTypedInput } from "@/shared/dialog";

/**
 * «Хувийн төсөл үүсгэх»: a name, and — in the desktop app, which can reach the
 * person's disk — a folder the assistant may work in. On the web the folder is
 * offered but waits for the app.
 */
export function WorkProjectDialog({
  open,
  onOpenChange,
  onMade,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onMade: () => void;
}) {
  const { t } = useI18n();
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState("");
  const make = async () => {
    setBusy(true);
    setFailure("");
    try {
      await api.addWorkProject({ name: name.trim() });
      setName("");
      onMade();
      onOpenChange(false);
    } catch {
      setFailure(t("work.common.failed"));
    } finally {
      setBusy(false);
    }
  };
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent {...keepTypedInput()} className="max-w-[460px]">
        <DialogHeader>
          <DialogTitle>{t("home.work.project.new_title")}</DialogTitle>
          <DialogDescription className="sr-only">{t("home.work.project.folder_hint")}</DialogDescription>
        </DialogHeader>
        <form
          className="flex flex-col gap-4"
          onSubmit={(event) => {
            event.preventDefault();
            if (name.trim()) void make();
          }}
        >
          <label className="flex flex-col gap-1.5 text-sm font-semibold text-foreground">
            {t("home.work.project.name")}
            <Input
              autoFocus
              required
              maxLength={100}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={t("home.work.project.name_hint")}
            />
          </label>
          <div className="flex flex-col gap-1.5">
            <span className="text-sm font-semibold text-foreground">{t("home.work.project.folder")}</span>
            <button
              type="button"
              disabled
              className="flex h-11 items-center gap-2 rounded-[10px] border border-line px-3.5 text-start text-sm text-subtle disabled:cursor-not-allowed"
            >
              <Plus aria-hidden className="size-4" />
              {t("home.work.project.choose_folder")}
            </button>
            <span className="text-xs text-subtle">{t("home.work.project.folder_hint")}</span>
          </div>
          {failure && (
            <p role="alert" className="m-0 text-sm text-danger">
              {failure}
            </p>
          )}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              {t("work.common.cancel")}
            </Button>
            <Button type="submit" disabled={!name.trim() || busy}>
              {t("home.work.project.create")}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
