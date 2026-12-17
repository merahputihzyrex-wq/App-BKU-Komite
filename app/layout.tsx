import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: "BKU Komite - SMK Ma'arif 1 Sendang Agung",
  description:
    "Aplikasi Buku Kas Umum (BKU) dan Laporan Pertanggungjawaban Keuangan Komite SMK Ma'arif 1 Sendang Agung.",
  openGraph: {
    title: "BKU Komite - SMK Ma'arif 1 Sendang Agung",
    description:
      "Aplikasi Buku Kas Umum (BKU) dan Laporan Pertanggungjawaban Keuangan Komite SMK Ma'arif 1 Sendang Agung.",
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: "BKU Komite - SMK Ma'arif 1 Sendang Agung",
    description:
      "Aplikasi Buku Kas Umum (BKU) dan Laporan Pertanggungjawaban Keuangan Komite SMK Ma'arif 1 Sendang Agung.",
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        {/* eslint-disable-next-line @next/next/no-page-custom-font */}
        <link
          href="https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;500;600;700&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body
        suppressHydrationWarning
        className="min-h-screen bg-[#f2f6fc] font-[family-name:var(--font-sans)] text-[#0b192c] antialiased"
      >
        {children}
      </body>
    </html>
  );
}
