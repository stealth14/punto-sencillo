"use client";

import { useEffect } from "react";

export default function PwaRegistration() {
  useEffect(() => {
    // Never intercept requests from the Next.js development server.
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator) || !window.isSecureContext) return;

    void navigator.serviceWorker.register("/sw.js", {
      scope: "/",
      updateViaCache: "none",
    }).catch(error => console.warn("Service worker registration failed", error));
  }, []);

  return null;
}
