import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(
    process.env.VERCEL_PROJECT_PRODUCTION_URL
      ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
      : "http://localhost:3000"
  ),
  title: "Economist Daily | Dasbor Makroekonomi Indonesia & Global",
  description:
    "Dasbor makroekonomi Indonesia dan global bergaya editorial untuk memindai kondisi harian, mekanisme transmisi 12 bulan, dan 5 pilar indikator utama.",
  applicationName: "Economist Daily",
  appleWebApp: {
    capable: true,
    title: "Economist Daily",
    statusBarStyle: "default",
  },
  icons: {
    icon: [
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [
      { url: "/icons/apple-touch-icon.png", sizes: "180x180", type: "image/png" },
    ],
  },
  openGraph: {
    title: "Economist Daily | Dasbor Makroekonomi Indonesia & Global",
    description:
      "Dasbor makroekonomi Indonesia dan global bergaya editorial untuk memindai kondisi harian, mekanisme transmisi 12 bulan, dan 5 pilar indikator utama.",
    siteName: "Economist Daily",
    locale: "id_ID",
    type: "website",
    images: [
      {
        url: "/icons/icon-512.png",
        width: 512,
        height: 512,
        alt: "Economist Daily",
      },
    ],
  },
};

export const viewport: Viewport = {
  themeColor: "#FAF9F6",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="id">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Merriweather:wght@400;700;900&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap"
        />
      </head>
      <body className="min-h-screen bg-[#FAF9F6] text-[#111827] antialiased selection:bg-[#FEE2E2] selection:text-[#111827]">
        {children}
      </body>
    </html>
  );
}
