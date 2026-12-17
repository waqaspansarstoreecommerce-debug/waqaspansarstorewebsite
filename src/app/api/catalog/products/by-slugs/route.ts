import { NextResponse } from "next/server";
import { getPublicProductsBySlugs } from "@/services/public-catalog.service";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const raw = searchParams.get("slugs") || "";
  const slugs = raw.split(",").map((slug) => slug.trim()).filter(Boolean);
  if (slugs.length > 100) return NextResponse.json({ success: false, error: "At most 100 product slugs may be requested." }, { status: 400 });
  if (slugs.some((slug) => !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug))) return NextResponse.json({ success: false, error: "Invalid product slug." }, { status: 400 });

  try {
    const products = await getPublicProductsBySlugs(slugs);
    return NextResponse.json({ success: true, products });
  } catch (error) {
    const code = typeof error === "object" && error !== null && "code" in error
      ? String(error.code)
      : "unknown";
    const name = error instanceof Error ? error.name : "Error";
    console.error("Public product lookup failed.", { code, name });
    return NextResponse.json(
      { success: false, error: "Product details are temporarily unavailable." },
      { status: 503 },
    );
  }
}
