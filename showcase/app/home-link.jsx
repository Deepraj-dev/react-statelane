"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export function HomeLink() {
  const pathname = usePathname();

  function handleNavigate(event) {
    if (pathname !== "/") return;

    event.preventDefault();
    const { hash, pathname: currentPath, search } = window.location;
    if (hash) window.history.replaceState(null, "", currentPath + search);
    window.scrollTo({ top: 0, behavior: "auto" });
  }

  return (
    <Link className="wordmark" href="/" aria-label="React Statelane home" onNavigate={handleNavigate}>
      <span className="brand-mark" aria-hidden="true"><i /><i /><i /></span>
      <span>React Statelane</span>
    </Link>
  );
}
