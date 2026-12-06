import type { NextRequest } from "next/server";
import { serverClient } from "../../lib/supabase/server";
import { confirm } from "./handler";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const client = await serverClient();
  return confirm(request, client ? client.auth : null);
}
