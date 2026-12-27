"use client";

import { useRouter } from "next/navigation";

export function PortalSwitcher({ role, side, current }: { role: string; side: string | null; current: "admin" | "guest" }) {
  const router = useRouter();
  const isSuper = role === "super_admin";
  return (
    <div className="flex flex-wrap items-center gap-2">
      {current === "admin" ? (
        <>
          {isSuper && <><button onClick={() => router.push("/admin/?mode=super")} className="rounded-full border px-3 py-2 text-xs font-semibold" style={{ borderColor: "var(--line)" }}>Super Admin</button><button onClick={() => router.push("/admin/?mode=side&side=bride")} className="rounded-full border px-3 py-2 text-xs font-semibold" style={{ borderColor: "var(--line)" }}>Bride Admin</button><button onClick={() => router.push("/admin/?mode=side&side=groom")} className="rounded-full border px-3 py-2 text-xs font-semibold" style={{ borderColor: "var(--line)" }}>Groom Admin</button></>}
          {!isSuper && <span className="rounded-full px-3 py-2 text-xs font-semibold" style={{ background: "var(--soft)" }}>{side ? side.replace(/^./, side[0].toUpperCase()) : "Admin"} view</span>}
          <button onClick={() => router.push("/guests/")} className="rounded-full border px-3 py-2 text-xs font-semibold" style={{ borderColor: "var(--line)" }}>Guest view</button>
        </>
      ) : (
        <><button onClick={() => router.push(isSuper ? "/admin/?mode=super" : "/admin/")} className="rounded-full border px-3 py-2 text-xs font-semibold" style={{ borderColor: "var(--line)" }}>{isSuper ? "Super Admin view" : "Admin view"}</button>{isSuper && <><button onClick={() => router.push("/admin/?mode=side&side=bride")} className="rounded-full border px-3 py-2 text-xs font-semibold" style={{ borderColor: "var(--line)" }}>Bride Admin</button><button onClick={() => router.push("/admin/?mode=side&side=groom")} className="rounded-full border px-3 py-2 text-xs font-semibold" style={{ borderColor: "var(--line)" }}>Groom Admin</button></>}</>
      )}
    </div>
  );
}
