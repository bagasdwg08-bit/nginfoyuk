import { NextRequest, NextResponse } from "next/server";
import { getLivingAssistancePayload } from "@/lib/news-service";

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const city = searchParams.get("city") ?? "jakarta";
  return NextResponse.json(getLivingAssistancePayload(city));
}
