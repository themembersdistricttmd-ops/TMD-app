import "./globals.css";
import TMDNavigation from "@/components/TMDNavigation";
import TMDGlobalHeader from "@/components/TMDGlobalHeader";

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
        <TMDGlobalHeader />
        {children}
        <TMDNavigation />
      </body>
    </html>
  );
}
