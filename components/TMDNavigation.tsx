"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const items = [
  { label: "Home", href: "/", icon: "home" },
  { label: "Explore", href: "/explore", icon: "search" },
  { label: "Create", href: "/#create-post", icon: "plus", create: true },
  { label: "District", href: "/district", icon: "users" },
  { label: "Profile", href: "/profile", icon: "user" },
] as const;

function NavIcon({ name }: { name: string }) {
  const common = { fill: "none", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  if (name === "home") return <svg viewBox="0 0 24 24" aria-hidden="true" {...common}><path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z" /></svg>;
  if (name === "search") return <svg viewBox="0 0 24 24" aria-hidden="true" {...common}><circle cx="10.8" cy="10.8" r="6.8" /><path d="m16 16 5 5" /></svg>;
  if (name === "plus") return <svg viewBox="0 0 24 24" aria-hidden="true" {...common}><path d="M12 5v14M5 12h14" /></svg>;
  if (name === "users") return <svg viewBox="0 0 24 24" aria-hidden="true" {...common}><path d="M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" /><circle cx="10" cy="7" r="4" /><path d="M20 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" /></svg>;
  return <svg viewBox="0 0 24 24" aria-hidden="true" {...common}><circle cx="12" cy="8" r="4" /><path d="M4 21a8 8 0 0 1 16 0" /></svg>;
}

export default function TMDNavigation() {
  const pathname = usePathname() || "/";
  return (
    <nav aria-label="Main navigation" className="tmd-bottom-nav">
      {items.map((item) => {
        const active = item.href === "/" ? pathname === "/" : item.href === "/explore" ? pathname === "/explore" || pathname.startsWith("/artists/") : item.href === "/district" ? pathname === "/district" : item.href === "/profile" ? pathname === "/profile" : false;
        return (
          <Link key={item.href} href={item.href} aria-current={active ? "page" : undefined} className={`tmd-bottom-nav-item ${active ? "is-active" : ""} ${"create" in item && item.create ? "tmd-create-nav-item" : ""}`}>
            <span className={`tmd-bottom-nav-icon ${"create" in item && item.create ? "tmd-create-nav-icon" : ""}`}><NavIcon name={item.icon} /></span>
            <span>{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
