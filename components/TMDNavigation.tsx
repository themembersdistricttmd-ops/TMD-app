"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";

const items = [
  { label: "Home", href: "/", icon: "home" },
  { label: "Explore", href: "/explore", icon: "search" },
  { label: "Series", href: "/series", icon: "series" },
  { label: "Music", href: "/music", icon: "music" },
  { label: "District", href: "/district", icon: "users" },
] as const;

function NavIcon({ name }: { name: string }) {
  const common = { fill: "none", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  if (name === "home") return <svg viewBox="0 0 24 24" aria-hidden="true" {...common}><path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z" /></svg>;
  if (name === "search") return <svg viewBox="0 0 24 24" aria-hidden="true" {...common}><circle cx="10.8" cy="10.8" r="6.8" /><path d="m16 16 5 5" /></svg>;
  if (name === "series") return <svg viewBox="0 0 24 24" aria-hidden="true" {...common}><rect x="3" y="5" width="18" height="14" rx="2" /><path d="m10 9 5 3-5 3zM7 2v3M17 2v3" /></svg>;
  if (name === "music") return <svg viewBox="0 0 24 24" aria-hidden="true" {...common}><path d="M9 18V5l12-2v13" /><circle cx="6" cy="18" r="3" /><circle cx="18" cy="16" r="3" /></svg>;
  if (name === "users") return <svg viewBox="0 0 24 24" aria-hidden="true" {...common}><path d="M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" /><circle cx="10" cy="7" r="4" /><path d="M20 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" /></svg>;
  return null;
}

export default function TMDNavigation() {
  const pathname = usePathname() || "/";
  const previousPath = useRef(pathname);
  useEffect(() => {
    const from = previousPath.current;
    if (pathname === "/admin" && from === "/admin/operations") {
      const saved = Number(window.sessionStorage.getItem("tmd-admin-dashboard-scroll") || 0);
      window.scrollTo({ top: saved, left: 0, behavior: "auto" });
    } else {
      window.scrollTo({ top: 0, left: 0, behavior: "auto" });
    }
    previousPath.current = pathname;
  }, [pathname]);

  useEffect(() => {
    if (pathname !== "/admin") return;
    const saveScroll = () => window.sessionStorage.setItem("tmd-admin-dashboard-scroll", String(window.scrollY));
    saveScroll();
    window.addEventListener("scroll", saveScroll, { passive: true });
    return () => {
      saveScroll();
      window.removeEventListener("scroll", saveScroll);
    };
  }, [pathname]);

  return (
    <nav aria-label="Main navigation" className="tmd-bottom-nav">
      {items.map(item => {
        const active =
          item.href === "/" ? pathname === "/" :
          item.href === "/explore" ? pathname === "/explore" || pathname.startsWith("/artists/") :
          item.href === "/series" ? pathname === "/series" || pathname.startsWith("/series/") :
          item.href === "/district" ? pathname === "/district" || pathname.startsWith("/district/") :
          pathname === "/music" || pathname.startsWith("/music/") || pathname === "/wayne35" || pathname.startsWith("/artist/");
        return (
          <Link key={item.href} href={item.href} prefetch={true} aria-current={active ? "page" : undefined} className={"tmd-bottom-nav-item " + (active ? "is-active" : "")}
            onClick={event => { if (pathname === item.href) { event.preventDefault(); window.scrollTo({ top: 0, left: 0, behavior: "smooth" }); } }}>
            <span className="tmd-bottom-nav-icon"><NavIcon name={item.icon} /></span><span>{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
