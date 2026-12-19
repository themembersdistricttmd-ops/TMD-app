import "./globals.css";
import TMDAppChrome from "@/components/TMDAppChrome";
import AnalyticsTracker from "@/components/AnalyticsTracker";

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
        <TMDAppChrome />
        {children}
        <AnalyticsTracker />
      </body>
    </html>
  );
}
