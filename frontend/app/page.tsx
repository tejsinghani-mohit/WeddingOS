"use client";

import Link from "next/link";
import { Heart, ShieldCheck, Users } from "lucide-react";
import { APP_BASE_PATH } from "@/lib/config";

export default function HomePage() {
  return (
    <main className="grid min-h-screen place-items-center px-5 py-12">
      <div className="w-full max-w-2xl">
        <div className="mb-10 text-center">
          <div className="mx-auto mb-4 grid h-14 w-14 place-items-center rounded-2xl" style={{ background: "var(--soft)", color: "var(--gold)" }}><Heart size={26} /></div>
          <h1 className="text-3xl font-semibold">WeddingOS</h1>
          <p className="mt-2 text-sm" style={{ color: "var(--muted)" }}>One celebration. Two family portals.</p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Link href={`${APP_BASE_PATH}/admin/`} className="rounded-2xl border bg-white p-6 transition hover:shadow-md" style={{ borderColor: "var(--line)" }}>
            <ShieldCheck size={25} style={{ color: "var(--gold)" }} />
            <h2 className="mt-4 text-lg font-semibold">Admin portal</h2>
            <p className="mt-2 text-sm" style={{ color: "var(--muted)" }}>Manage guests, events, accommodation and wedding operations.</p>
            <span className="mt-5 inline-block text-sm font-semibold">Continue to admin →</span>
          </Link>
          <Link href={`${APP_BASE_PATH}/guest/`} className="rounded-2xl border bg-white p-6 transition hover:shadow-md" style={{ borderColor: "var(--line)" }}>
            <Users size={25} style={{ color: "var(--gold)" }} />
            <h2 className="mt-4 text-lg font-semibold">Guest portal</h2>
            <p className="mt-2 text-sm" style={{ color: "var(--muted)" }}>View your invitation, RSVP, event schedule and stay details.</p>
            <span className="mt-5 inline-block text-sm font-semibold">Continue to guest →</span>
          </Link>
        </div>
      </div>
    </main>
  );
}
