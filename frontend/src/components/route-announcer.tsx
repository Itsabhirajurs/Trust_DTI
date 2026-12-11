"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";

import { appCopy, navItems } from "@/content/copy";

function pageLabel(pathname: string | null): string {
  if (!pathname) return appCopy.name;
  const item = navItems.find(
    (entry) => pathname === entry.href || pathname.startsWith(`${entry.href}/`),
  );
  return item ? `${item.label} page` : `${appCopy.name} page`;
}

export function RouteAnnouncer() {
  const pathname = usePathname();
  const previousPath = useRef(pathname);
  const [message, setMessage] = useState("");

  useEffect(() => {
    if (previousPath.current === pathname) return;
    previousPath.current = pathname;
    setMessage(`${pageLabel(pathname)} loaded`);
  }, [pathname]);

  return (
    <div aria-live="polite" aria-atomic="true" role="status" className="sr-only">
      {message}
    </div>
  );
}
