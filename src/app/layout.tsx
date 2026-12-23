import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import { Providers } from "@/components/Providers";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { NavigationProgress } from "@/components/NavigationProgress";

const inter = Inter({ subsets: ["latin"] });

const appUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";

export const metadata: Metadata = {
  metadataBase: new URL(appUrl),
  title: {
    default: "RantelRooms — Clean Rental Room Search",
    template: "%s | RantelRooms",
  },
  description:
    "Find rental rooms, apartments, and studios with transparent utility costs, parking, rules, and map locations within up to 10 km.",
  keywords: [
    "rental rooms",
    "rooms for rent",
    "1 BHK",
    "2 BHK",
    "PG",
    "hostel",
    "studio apartment",
    "RantelRooms",
  ],
  openGraph: {
    title: "RantelRooms — Clean Rental Room Search",
    description:
      "Search verified rental rooms with transparent rent, electricity/water costs, parking, house rules, and 1–10 km radius map view.",
    type: "website",
    siteName: "RantelRooms",
    images: [{ url: "/logo.png", width: 512, height: 512, alt: "RantelRooms" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "RantelRooms — Clean Rental Room Search",
    description:
      "Clean, transparent rental rooms with radius map search, parking, and utility cost breakdowns.",
    images: ["/logo.png"],
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className={`${inter.className} flex min-h-screen w-full flex-col overflow-x-clip`}>
        <Providers>
          <NavigationProgress />
          <Navbar />
          <main className="w-full min-w-0 flex-1 overflow-x-clip">{children}</main>
          <Footer />
        </Providers>
      </body>
    </html>
  );
}
