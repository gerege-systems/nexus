import { useEffect, useRef } from "react";

/**
 * A link straight to one detail's editor: `?edit=<code>` (person.phone_alt, org.address.line …), as a request
 * for missing details gives it (the contract's «дутуу мэдээлэл»). The row whose code it names opens itself once
 * and comes into view; the others do nothing.
 */
export function useEditFromLink(codes: string[], open: () => void) {
  const done = useRef(false);
  const key = codes.join(",");
  useEffect(() => {
    if (done.current || typeof window === "undefined") return;
    const wanted = new URLSearchParams(window.location.search).get("edit");
    if (!wanted || !key.split(",").includes(wanted)) return;
    done.current = true;
    open();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- opened once, with the row as it first drew
  }, [key]);
}
