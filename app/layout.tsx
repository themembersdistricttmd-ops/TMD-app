import "./globals.css";
import TMDNavigation from "@/components/TMDNavigation";
import Link from "next/link";

export const metadata = {
  title: "TMD — The Members District",
  description: "The Members District artist and fan platform.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>
        <header className="tmd-global-header">
          <Link href="/" aria-label="TMD — The Members District home">
            <img src="/tmd-logo.svg" alt="TMD — The Members District" />
          </Link>
        </header>
        {children}
        <TMDNavigation />
      </body>
    </html>
  );
}
