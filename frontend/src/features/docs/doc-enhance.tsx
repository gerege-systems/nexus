"use client";

import { useEffect } from "react";

/** The code cards' copy buttons (src/features/docs/docs renders them empty): label, copy, a moment of «copied». */
export default function DocEnhance({ english }: { english: boolean }) {
  useEffect(() => {
    const label = english ? "Copy" : "Хуулах";
    const done = english ? "Copied" : "Хуулсан";
    const buttons = [...document.querySelectorAll<HTMLButtonElement>(".doc [data-copy]")];
    const handlers = buttons.map((button) => {
      button.textContent = label;
      const onClick = () => {
        const lines = button.closest(".doc-cb")?.querySelectorAll(".ln > span");
        const text = lines ? [...lines].map((line) => line.textContent ?? "").join("\n") : "";
        navigator.clipboard?.writeText(text).then(() => {
          button.textContent = done;
          button.setAttribute("data-done", "");
          window.setTimeout(() => {
            button.textContent = label;
            button.removeAttribute("data-done");
          }, 1600);
        });
      };
      button.addEventListener("click", onClick);
      return () => button.removeEventListener("click", onClick);
    });
    return () => handlers.forEach((off) => off());
  }, [english]);
  return null;
}
