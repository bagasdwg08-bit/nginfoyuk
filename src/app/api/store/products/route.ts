import { NextResponse } from "next/server";
import { STORE_PRODUCTS } from "@/lib/news-service";

export async function GET() {
  return NextResponse.json({
    items: STORE_PRODUCTS,
  });
}
