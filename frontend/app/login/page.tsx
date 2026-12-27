"use client";

import { useEffect } from "react";

export default function LegacyLoginRedirect() {
  useEffect(() => {
    window.location.replace("/WeddingOS/admin/login/");
  }, []);
  return <main className="grid min-h-screen place-items-center">Redirecting to admin sign in…</main>;
}
