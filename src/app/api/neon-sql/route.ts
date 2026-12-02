import { NextResponse } from "next/server";
import { NEON_SETUP_SQL } from "@/db/bootstrap";

export async function GET() {
  return new NextResponse(NEON_SETUP_SQL, {
    status: 200,
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Content-Disposition": 'attachment; filename="cipriano-neon-setup.sql"',
    },
  });
}
