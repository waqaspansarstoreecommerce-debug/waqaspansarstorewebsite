import type { Metadata } from "next";
import { Geist, Geist_Mono, Noto_Naskh_Arabic } from "next/font/google";
import { getPublicStoreSettings, normalizePublicSiteUrl } from "@/services/public-store-settings.service";
import "./globals.css";
import { CartProvider } from "@/context/cart-context";
import { WishlistProvider } from "@/context/wishlist-context";
import { AuthProvider } from "@/context/auth-context";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const notoUrdu = Noto_Naskh_Arabic({
  variable: "--font-urdu",
  subsets: ["arabic"],
  weight: ["400", "500", "600", "700"],
});

async function getMetadataSettings() {
  "use cache";
  return getPublicStoreSettings();
}

export async function generateMetadata(): Promise<Metadata> {
  const settings = await getMetadataSettings();
  const metadataBase = normalizePublicSiteUrl(settings.general.websiteUrl);

  const socialImage = settings.seo.socialImageUrl
    ? (() => {
        try {
          const url = new URL(settings.seo.socialImageUrl);
          return url.protocol === "http:" || url.protocol === "https:" ? url.toString() : undefined;
        } catch {
          return undefined;
        }
      })()
    : undefined;

  return {
    title: {
      default: settings.seo.title || settings.general.storeName,
      template: "%s | " + settings.general.storeName,
    },
    description: settings.seo.description || undefined,
    keywords: settings.seo.keywords ? settings.seo.keywords.split(",").map((keyword) => keyword.trim()).filter(Boolean) : undefined,
    applicationName: settings.general.storeName,
    metadataBase,
    openGraph: {
      title: settings.seo.title || settings.general.storeName,
      description: settings.seo.description || undefined,
      siteName: settings.general.storeName,
      ...(socialImage ? { images: [{ url: socialImage }] } : {}),
    },
    twitter: {
      card: socialImage ? "summary_large_image" : "summary",
      title: settings.seo.title || settings.general.storeName,
      description: settings.seo.description || undefined,
      ...(socialImage ? { images: [socialImage] } : {}),
    },
  };
}

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      dir="ltr"
      data-scroll-behavior="smooth"
      className={`${geistSans.variable} ${geistMono.variable} ${notoUrdu.variable}`}
    >
      <body className="min-h-screen antialiased">
        <CartProvider>
          <WishlistProvider>
            <AuthProvider>{children}</AuthProvider>
          </WishlistProvider>
        </CartProvider>
      </body>
    </html>
  );
}
