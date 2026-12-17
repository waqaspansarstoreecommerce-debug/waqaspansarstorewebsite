import { NextResponse } from "next/server";
import { getPublicCatalogPage } from "@/services/public-catalog.service";
import { isFirebaseAdminConfigured } from "@/lib/firebase/admin";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const search = (searchParams.get("search") || "").trim();
  const categoryId = searchParams.get("categoryId") || "all";
  const sort = searchParams.get("sort") || "default";
  const requestedLimit = Number(searchParams.get("limit") || "8");
  const cursor = searchParams.get("cursor") || "";

  if (search.length > 100) {
    return NextResponse.json({ success: false, error: "Search text must not exceed 100 characters." }, { status: 400 });
  }
  if (!["default", "name-asc", "name-desc", "price-asc", "price-desc"].includes(sort)) {
    return NextResponse.json({ success: false, error: "Invalid sort option." }, { status: 400 });
  }
  if (!Number.isInteger(requestedLimit) || requestedLimit < 1 || requestedLimit > 100) {
    return NextResponse.json({ success: false, error: "Limit must be an integer between 1 and 100." }, { status: 400 });
  }
  if (cursor) {
    if (!/^[A-Za-z0-9_-]+$/.test(cursor)) {
      return NextResponse.json({ success: false, error: "Invalid pagination cursor." }, { status: 400 });
    }
    try {
      const decoded = Buffer.from(cursor, "base64url").toString("utf8");
      if (!decoded || Buffer.from(decoded, "utf8").toString("base64url") !== cursor) {
        return NextResponse.json({ success: false, error: "Invalid pagination cursor." }, { status: 400 });
      }
    } catch {
      return NextResponse.json({ success: false, error: "Invalid pagination cursor." }, { status: 400 });
    }
  }
  if (categoryId.length > 128) {
    return NextResponse.json({ success: false, error: "Invalid category filter." }, { status: 400 });
  }
  if (!isFirebaseAdminConfigured()) {
    return NextResponse.json(
      { success: false, error: "Products are temporarily unavailable. Please try again later." },
      { status: 503 },
    );
  }

  try {
    const page = await getPublicCatalogPage({
      search,
      categoryId,
      sort: sort as "default" | "name-asc" | "name-desc" | "price-asc" | "price-desc",
      limit: requestedLimit,
      cursor,
    });
    return NextResponse.json({ success: true, ...page });
  } catch (error) {
    const code =
      typeof error === "object" && error !== null && "code" in error
        ? String(error.code)
        : "unknown";
    const name = error instanceof Error ? error.name : "Error";
    console.error("Public product catalog query failed.", { code, name });
    return NextResponse.json(
      { success: false, error: "Products are temporarily unavailable. Please try again later." },
      { status: 503 },
    );
  }
}
