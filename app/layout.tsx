import type { Metadata, Viewport } from "next";
import "./globals.css";
import PwaProvider from "@/components/PwaProvider";
import { ThemeProvider } from "@/components/ThemeProvider";
import CookieConsentBanner from "@/components/privacy/CookieConsentBanner";

// Offline/sandboxed resilient font definition preserving the existing typography cascade
const inter = {
  variable: "font-sans",
};

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_APP_URL || "https://cognalyze-gules.vercel.app"),
  title: {
    default: "Cognalyze | Career & Hiring Intelligence",
    template: "%s | Cognalyze",
  },
  description: "Evidence before decisions. Connect resumes, projects, GitHub activity, skills, and verified evidence into one career and hiring intelligence layer.",
  alternates: {
    canonical: "/",
  },
  applicationName: "Cognalyze",
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "Cognalyze",
  },
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "any" },
      { url: "/icons/icon-192x192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/icon-512x512.png", sizes: "512x512", type: "image/png" }
    ],
    shortcut: ["/favicon.ico"],
    apple: [
      { url: "/icons/apple-touch-icon.png", sizes: "180x180", type: "image/png" }
    ]
  },
  openGraph: {
    title: "Cognalyze • Evidence-First Career & Hiring Intelligence",
    description: "Evidence before decisions. Connect resumes, projects, GitHub activity, skills, and verified evidence into one hiring intelligence layer.",
    url: "https://cognalyze-gules.vercel.app/",
    siteName: "Cognalyze",
    images: [
      {
        url: "/og-image.png",
        width: 1200,
        height: 630,
        alt: "Cognalyze • Evidence-First Career & Hiring Intelligence",
      },
    ],
    locale: "en_US",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Cognalyze • Evidence-First Career & Hiring Intelligence",
    description: "Evidence before decisions. Connect resumes, projects, GitHub activity, skills, and verified evidence into one hiring intelligence layer.",
    images: ["/og-image.png"],
  },
  keywords: ["Hiring Intelligence", "Evidence-First Recruitment", "Student DNA", "Role DNA", "Decision Room", "Verified Skills"]
};

export const viewport: Viewport = {
  themeColor: "#152C4B",
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
  viewportFit: "cover"
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${inter.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <head>
        <link rel="dns-prefetch" href="https://interview-intelligence-sigma.vercel.app" />
        <link rel="preconnect" href="https://interview-intelligence-sigma.vercel.app" crossOrigin="anonymous" />
        <script
          dangerouslySetInnerHTML={{
            __html: `
              (function() {
                try {
                  var t = localStorage.getItem('cognalyze-theme') || localStorage.getItem('cognalyze_theme');
                  if (t === 'dark') {
                    document.documentElement.setAttribute('data-theme', 'dark');
                    document.documentElement.classList.add('dark');
                  } else {
                    document.documentElement.setAttribute('data-theme', 'light');
                    document.documentElement.classList.remove('dark');
                  }
                } catch (e) {}
              })();
            `,
          }}
        />
      </head>
      <body className="min-h-full flex flex-col font-sans" style={{ margin: 0, padding: 0 }}>
        <a href="#main-content" className="skip-to-content">
          Skip to main content
        </a>
        <ThemeProvider>
          <PwaProvider>{children}</PwaProvider>
          <CookieConsentBanner />
        </ThemeProvider>
      </body>
    </html>
  );
}
