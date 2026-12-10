import { timingSafeEqual } from "node:crypto";
import { after, NextResponse, type NextRequest } from "next/server";
import { geminiEmbed } from "@/lib/ingest/embed";
import { processPending } from "@/lib/ingest/process-batch";
import { createAdminClient } from "@/lib/supabase/admin";

// Called every minute by Supabase pg_cron (via pg_net) while documents are waiting.
export const maxDuration = 300;

function authorized(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  const given = Buffer.from(request.headers.get("authorization") ?? "");
  const expected = Buffer.from(`Bearer ${secret}`);
  return given.length === expected.length && timingSafeEqual(given, expected);
}

export async function POST(request: NextRequest) {
  if (!authorized(request)) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  // Respond at once (pg_net doesn't wait); the work continues after the response.
  after(async () => {
    try {
      const result = await processPending({ db: createAdminClient(), embed: geminiEmbed });
      if (result.documents.length) {
        console.info("ingest tick", JSON.stringify(result));
      }
    } catch (err) {
      console.error("ingest tick failed:", (err as Error).message);
    }
  });

  return NextResponse.json({ accepted: true }, { status: 202 });
}
