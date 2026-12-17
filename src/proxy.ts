import { getFirestore } from "firebase-admin/firestore";
import { NextResponse, type NextRequest } from "next/server";
import { getFirebaseAdminApp, isFirebaseAdminConfigured } from "@/lib/firebase/admin";

const resourceCollections = {
  product: "products",
  categories: "categories",
  collections: "collections",
} as const;

type ResourceKind = keyof typeof resourceCollections;

function notFoundResponse(request: NextRequest) {
  const html = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="robots" content="noindex">
    <title>Page not found | WAQAS PANSAR STORE</title>
    <style>
      body{margin:0;background:#F7F3E8;color:#252824;font-family:Arial,Helvetica,sans-serif}
      main{box-sizing:border-box;display:flex;min-height:100vh;align-items:center;justify-content:center;padding:3rem 1.5rem;text-align:center}
      section{max-width:36rem}
      .brand{color:#C39A43;font-size:.875rem;font-weight:700;letter-spacing:.14em;text-transform:uppercase}
      .code,.title{color:#173F35;font-weight:700}
      .code{margin:1.5rem 0 0}
      .title{margin:.5rem 0 0;font-size:clamp(1.875rem,5vw,2.25rem)}
      .message{margin:1rem 0 0;color:#686C65;line-height:1.75}
      nav{display:flex;flex-wrap:wrap;justify-content:center;gap:.75rem;margin-top:1.75rem}
      a{display:inline-flex;min-height:2.75rem;align-items:center;border:1px solid #A8BAA2;border-radius:.625rem;padding:.5rem 1.25rem;color:#173F35;font-weight:600;text-decoration:none}
      a:last-child{border-color:#173F35;background:#173F35;color:#fff}
      a:focus-visible{outline:3px solid #C39A43;outline-offset:3px}
    </style>
  </head>
  <body>
    <main>
      <section>
        <p class="brand">WAQAS PANSAR STORE</p>
        <p class="code">404</p>
        <h1 class="title">Page not found</h1>
        <p class="message">This page may have moved, or the item may no longer be available.</p>
        <nav aria-label="Not found navigation">
          <a href="/">Go to home</a>
          <a href="/shop">Browse the shop</a>
        </nav>
      </section>
    </main>
  </body>
</html>`;

  return new NextResponse(request.method === "HEAD" ? null : html, {
    status: 404,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "X-Robots-Tag": "noindex",
    },
  });
}

function safeErrorDetails(error: unknown) {
  const code =
    typeof error === "object" && error !== null && "code" in error
      ? String(error.code)
      : "unknown";
  const name = error instanceof Error ? error.name : "Error";
  return { code, name };
}

export async function proxy(request: NextRequest) {
  if (request.method !== "GET" && request.method !== "HEAD") {
    return NextResponse.next();
  }

  const match = /^\/(product|categories|collections)\/([^/]+)\/?$/.exec(
    request.nextUrl.pathname,
  );
  if (!match) return NextResponse.next();

  let slug: string;
  try {
    slug = decodeURIComponent(match[2]);
  } catch {
    return notFoundResponse(request);
  }

  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
    return notFoundResponse(request);
  }

  if (!isFirebaseAdminConfigured()) return NextResponse.next();

  const kind = match[1] as ResourceKind;
  try {
    const snapshot = await getFirestore(getFirebaseAdminApp())
      .collection(resourceCollections[kind])
      .where("slug", "==", slug)
      .limit(1)
      .get();
    const isActive = snapshot.docs.some(
      (document) => document.data().status === "active",
    );

    return isActive ? NextResponse.next() : notFoundResponse(request);
  } catch (error) {
    console.error(
      "[public-route-preflight] Could not verify a catalog slug.",
      safeErrorDetails(error),
    );
    return NextResponse.next();
  }
}

export const config = {
  matcher: ["/product/:slug", "/categories/:slug", "/collections/:slug"],
};
