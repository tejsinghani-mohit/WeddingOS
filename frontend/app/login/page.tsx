"use client";

import { useEffect } from "react";

export default function LegacyLoginRedirect() {
  useEffect(() => {
    window.location.replace("/WeddingOS/");
  }, []);
  return <main className="grid min-h-screen place-items-center">Redirecting to WeddingOS sign in…</main>;
}
