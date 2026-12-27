"use client";

import { useState } from "react";
import { ChevronDown, Eye } from "lucide-react";

export function PortalSwitcher({ role, side, current }: { role: string; side: string | null; current: "admin" | "guest" }) {
  const [open, setOpen] = useState(false);
  const isSuper = role === "super_admin";

  function navigate(path: string) {
    setOpen(false);
    const basePath = window.location.pathname.startsWith("/WeddingOS") ? "/WeddingOS" : "";
    window.location.assign(`${basePath}${path}`);
  }

  return (
    <div className="relative">
      <button
        type="button"
        aria-expanded={open}
        aria-haspopup="menu"
        onClick={() => setOpen((value) => !value)}
        className="inline-flex items-center gap-2 rounded-full border bg-white px-4 py-2.5 text-sm font-semibold shadow-sm transition hover:shadow-md"
        style={{ borderColor: "var(--line)", color: "var(--ink)" }}
      >
        <Eye size={15} style={{ color: "var(--gold)" }} />
        Switch view
        <ChevronDown size={15} className={open ? "rotate-180 transition-transform" : "transition-transform"} />
      </button>

      {open && (
        <>
          <button aria-label="Close view menu" className="fixed inset-0 z-20 cursor-default" onClick={() => setOpen(false)} />
          <div role="menu" className="absolute right-0 z-30 mt-2 w-60 overflow-hidden rounded-2xl border bg-white p-2 shadow-xl" style={{ borderColor: "var(--line)" }}>
            <div className="px-3 pb-2 pt-2 text-xs font-semibold uppercase tracking-wider" style={{ color: "var(--muted)" }}>Choose a workspace</div>
            {isSuper ? (
              <>
                <button role="menuitem" onClick={() => navigate("/admin/?mode=super")} className="w-full rounded-xl px-3 py-2.5 text-left text-sm font-medium hover:bg-stone-100">Super Admin view</button>
                <button role="menuitem" onClick={() => navigate("/admin/?mode=side&side=bride")} className="w-full rounded-xl px-3 py-2.5 text-left text-sm font-medium hover:bg-stone-100">Bride Admin view</button>
                <button role="menuitem" onClick={() => navigate("/admin/?mode=side&side=groom")} className="w-full rounded-xl px-3 py-2.5 text-left text-sm font-medium hover:bg-stone-100">Groom Admin view</button>
                <button role="menuitem" onClick={() => navigate("/guests/")} className="w-full rounded-xl px-3 py-2.5 text-left text-sm font-medium hover:bg-stone-100">Guest view</button>
              </>
            ) : (
              <>
                <button role="menuitem" onClick={() => navigate("/admin/")} className="w-full rounded-xl px-3 py-2.5 text-left text-sm font-medium hover:bg-stone-100">{side ? `${side[0].toUpperCase()}${side.slice(1)} Admin view` : "Admin view"}</button>
                <button role="menuitem" onClick={() => navigate("/guests/")} className="w-full rounded-xl px-3 py-2.5 text-left text-sm font-medium hover:bg-stone-100">Guest view</button>
              </>
            )}
            <div className="mt-1 border-t px-3 pt-2 text-xs" style={{ borderColor: "var(--line)", color: "var(--muted)" }}>Your account permissions remain unchanged.</div>
          </div>
        </>
      )}
    </div>
  );
}
