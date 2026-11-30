import type { Metadata, Viewport } from "next";
import { Inter, Space_Grotesk } from "next/font/google";
import { PrefsProvider } from "@/components/PrefsProvider";
import { ServiceWorkerRegister } from "@/components/ServiceWorkerRegister";
import { getDevicePrefs } from "@/lib/i18n/server";
import "./globals.css";

const inter = Inter({ variable: "--font-inter", subsets: ["latin"] });
const spaceGrotesk = Space_Grotesk({
  variable: "--font-display",
  subsets: ["latin"],
  weight: ["500", "600", "700"],
});

export const metadata: Metadata = {
  title: "Lingo Diary",
  description: "Estude inglês um pouco todos os dias: diário, leituras, listening e conversa.",
  applicationName: "Lingo Diary",
  appleWebApp: { capable: true, title: "Lingo Diary", statusBarStyle: "default" },
  icons: {
    icon: [
      { url: "/icons/favicon-32.png", sizes: "32x32", type: "image/png" },
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
    ],
    apple: [{ url: "/icons/apple-touch-icon.png", sizes: "180x180" }],
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#F6F6F3" },
    { media: "(prefers-color-scheme: dark)", color: "#0F1115" },
  ],
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const { locale, theme } = await getDevicePrefs();
  return (
    <html
      lang={locale === "pt" ? "pt-BR" : "en"}
      data-theme={theme ?? undefined}
      className={`${inter.variable} ${spaceGrotesk.variable}`}
      suppressHydrationWarning
    >
      <body>
        <PrefsProvider initialLocale={locale} initialTheme={theme}>
          {children}
        </PrefsProvider>
        <ServiceWorkerRegister />
      </body>
    </html>
  );
}
