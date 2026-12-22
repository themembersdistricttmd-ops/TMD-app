import "./globals.css";
import TMDAppChrome from "@/components/TMDAppChrome";
import AnalyticsTracker from "@/components/AnalyticsTracker";
import { TMDMusicPlayerProvider } from "@/components/TMDMusicPlayer";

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
        <TMDMusicPlayerProvider>
          <TMDAppChrome />
          {children}
          <AnalyticsTracker />
        </TMDMusicPlayerProvider>
      </body>
    </html>
  );
}
