import type { Metadata, Viewport } from 'next';
import { AuthProvider } from '@/components/providers/AuthProvider';
import { ThemeProvider } from '@/components/providers/ThemeProvider';
import { ToastProvider } from '@/components/providers/ToastProvider';
import { Footer } from '@/components/layout/Footer';
import { Navbar } from '@/components/layout/Navbar';
import { SITE_URL } from '@/lib/api/config';
import './globals.css';

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#09090B',
};

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: 'GoPing — Sarkari Portal Health Tracker & Smart Exam Co-Pilot',
    template: '%s | GoPing',
  },
  description:
    'Live unofficial uptime, latency, and SSL telemetry for SSC, RRB, UPPSC, IBPS, UPSC, and NTA exam portals—plus smart eligibility matching and photo/signature auto-fix studio.',
  keywords: [
    'Sarkari portal status',
    'SSC website down',
    'RRB apply server status',
    'UPPSC portal health',
    'exam eligibility tracker',
    'photo signature validator India',
  ],
  openGraph: {
    type: 'website',
    locale: 'en_IN',
    siteName: 'GoPing',
    title: 'GoPing — Sarkari Portal Health Tracker & Smart Exam Co-Pilot',
    description:
      'Real-time latency & outage telemetry for Indian government exam portals.',
  },
  robots: {
    index: true,
    follow: true,
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en-IN" className="dark" suppressHydrationWarning>
      <body className="flex min-h-screen flex-col">
        <ThemeProvider>
          <ToastProvider>
            <AuthProvider>
              <Navbar />
              <main
                id="main-content"
                className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 sm:py-8 lg:px-8"
              >
                {children}
              </main>
              <Footer />
            </AuthProvider>
          </ToastProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
