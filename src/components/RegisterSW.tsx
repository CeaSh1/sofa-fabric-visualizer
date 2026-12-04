"use client";

import { useEffect } from "react";
import { isNativeShell } from "@/lib/api-url";

export function RegisterSW() {
  useEffect(() => {
    if (isNativeShell()) return;
    if (!("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js").catch(() => {
      // Kurulum olmadan da uygulama ekranda çalışır.
    });
  }, []);

  return null;
}
