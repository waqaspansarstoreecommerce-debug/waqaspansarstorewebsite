import type { ReactNode } from "react";
import { AnnouncementBar } from "@/components/layout/announcement-bar";
import { Header } from "@/components/layout/header";
import { Footer } from "@/components/layout/footer";
import { getPublicStoreSettings } from "@/services/public-store-settings.service";
import { connection } from "next/server";

export default async function StorefrontLayout({ children }: Readonly<{ children: ReactNode }>) {
  await connection();
  const settings = await getPublicStoreSettings();

  return (
    <div className="flex min-h-screen flex-col">
      <AnnouncementBar />
      <Header storeName={settings.general.storeName} />
      <main className="mx-auto w-full max-w-[1280px] flex-1 px-4 py-8 sm:px-6 lg:px-8 lg:py-12">
        {children}
      </main>
      <Footer />
    </div>
  );
}
