import type { NextConfig } from "next";

const serverEmulatorMode = process.env.FIREBASE_EMULATOR_MODE === "true";
const clientEmulatorMode =
  process.env.NEXT_PUBLIC_FIREBASE_EMULATOR_MODE === "true";

if (serverEmulatorMode !== clientEmulatorMode) {
  throw new Error(
    "FIREBASE_EMULATOR_MODE and NEXT_PUBLIC_FIREBASE_EMULATOR_MODE must both be enabled or disabled.",
  );
}

if (serverEmulatorMode) {
  const serverProjectId = process.env.FIREBASE_ADMIN_PROJECT_ID;
  const clientProjectId = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;
  if (
    !serverProjectId?.startsWith("demo-") ||
    serverProjectId !== clientProjectId
  ) {
    throw new Error(
      "Firebase emulator mode requires matching FIREBASE_ADMIN_PROJECT_ID and NEXT_PUBLIC_FIREBASE_PROJECT_ID values beginning with demo-.",
    );
  }
}

const nextConfig: NextConfig = {
  /* config options here */
  serverExternalPackages: ["firebase-admin"],
  allowedDevOrigins: ["127.0.0.1"],
  cacheComponents: true,
  partialPrefetching: true,
  images: {
    unoptimized: true,
    formats: ["image/avif", "image/webp"],
    remotePatterns: [
      {
        protocol: "https",
        hostname: "res.cloudinary.com",
        pathname: "/**",
      },
      {
        protocol: "https",
        hostname: "www.waqaspansar.store",
        pathname: "/category-images/**",
      },
      {
        protocol: "https",
        hostname: "waqaspansar.store",
        pathname: "/category-images/**",
      },
    ],
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
