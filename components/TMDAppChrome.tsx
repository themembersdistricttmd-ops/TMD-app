"use client";

import { usePathname } from "next/navigation";
import TMDNavigation from "@/components/TMDNavigation";
import TMDGlobalHeader from "@/components/TMDGlobalHeader";
import TMDPageSwipeBack from "@/components/TMDPageSwipeBack";

export default function TMDAppChrome() {
  const pathname = usePathname() || "/";
  const isEntryScreen = ["/account", "/login", "/join"].includes(pathname);

  if (isEntryScreen) return null;

  return (
    <>
      <TMDGlobalHeader />
      <TMDNavigation />
      <TMDPageSwipeBack />
    </>
  );
}
