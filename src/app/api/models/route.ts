import { getAvailableModels } from "./getAvailableModels";

// The lists themselves are cached for a month in getAvailableModels;
// keep the handler dynamic so a failed fetch isn't baked in at build time.
export const dynamic = "force-dynamic";

export async function GET() {
  return Response.json(await getAvailableModels(), {
    headers: { "Cache-Control": "public, max-age=3600" },
  });
}
