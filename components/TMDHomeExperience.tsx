"use client";

import TMDHomeSocialFeed from "@/components/TMDHomeSocialFeed";

/**
 * Home is TMD's social front door.
 * Keep the established profile experience elsewhere; Home prioritizes
 * Stories, artist publishing, visual posts and real social interactions.
 */
export default function TMDHomeExperience() {
  return (
    <main className="tmd-app-shell min-h-screen w-full min-w-0 overflow-x-clip bg-black pb-32 text-white">
      <TMDHomeSocialFeed showPosts />
    </main>
  );
}
