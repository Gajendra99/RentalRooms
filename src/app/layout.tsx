import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import { Providers } from "@/components/Providers";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { NavigationProgress } from "@/components/NavigationProgress";
import { getServerRuntimeConfig } from "@/lib/runtime-config";

const inter = Inter({ subsets: ["latin"] });

// Ensures runtime env vars (APP_URL, GOOGLE_MAPS_API_KEY, etc.) are read fresh on server requests
export const dynamic = "force-dynamic";

const appUrl = process.env.APP_URL || "http://localhost:3000";

export const metadata: Metadata = {
  metadataBase: new URL(appUrl),
  title: {
    default: "RentalRooms — Clean Rental Room Search",
    template: "%s | RentalRooms",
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
    "RentalRooms",
  ],
  openGraph: {
    title: "RentalRooms — Clean Rental Room Search",
    description:
      "Search verified rental rooms with transparent rent, electricity/water costs, parking, house rules, and 1–10 km radius map view.",
    type: "website",
    siteName: "RentalRooms",
    images: [{ url: "/logo.png", width: 512, height: 512, alt: "RentalRooms" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "RentalRooms — Clean Rental Room Search",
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
  const runtimeConfig = getServerRuntimeConfig();
  const serializedConfig = JSON.stringify(runtimeConfig).replace(/</g, "\\u003c");

  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `window.__RR_CONFIG__=${serializedConfig};`,
          }}
        />
      </head>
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
