"use client";

import Link from "next/link";
import { ArrowLeft, Heart, Users } from "lucide-react";
import { APP_BASE_PATH } from "@/lib/config";

export default function GuestPortalPage() {
  return (
    <main className="grid min-h-screen place-items-center px-5 py-12">
      <section className="w-full max-w-lg rounded-3xl border bg-white p-8 text-center shadow-sm" style={{ borderColor: "var(--line)" }}>
        <div className="mx-auto mb-5 grid h-12 w-12 place-items-center rounded-2xl" style={{ background: "var(--soft)", color: "var(--gold)" }}><Heart size={23} /></div>
        <div className="text-xs tracking-widest" style={{ color: "var(--muted)" }}>WEDDINGOS GUEST PORTAL</div>
        <h1 className="mt-3 text-2xl font-semibold">Your wedding, all in one place</h1>
        <p className="mt-3 text-sm leading-6" style={{ color: "var(--muted)" }}>The guest experience is being prepared. Your invitation, RSVP, event schedule and accommodation details will be available here.</p>
        <div className="mt-6 flex items-center justify-center gap-2 text-sm" style={{ color: "var(--gold)" }}><Users size={17} /> Guest access coming soon</div>
        <Link href={`${APP_BASE_PATH}/`} className="mt-8 inline-flex items-center gap-2 text-sm font-medium"><ArrowLeft size={15} /> Back to portals</Link>
      </section>
    </main>
  );
}
