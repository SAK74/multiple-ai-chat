import { unstable_cache } from "next/cache";
import type { Provider } from "../../types";
import {
  type AvailableModels,
  type ModelId,
  FALLBACK_MODELS,
  PROVIDERS,
} from "../../models";

/** How long a fetched model list is kept before it's refreshed. */
const REFRESH_INTERVAL = 60 * 60 * 24 * 30; // ~1 month
const MAX_MODELS = 8;

/** Non-chat or niche variants that shouldn't show up in the selector. */
const EXCLUDED =
  /(audio|realtime|tts|transcribe|image|search|instruct|codex|embedding|moderation|healthcare|live|robotics|omni|nano-banana|decision|preview|exp|latest|-pro\b|chat)/;

async function getJson<T>(url: string, headers: HeadersInit = {}) {
  const res = await fetch(url, { headers, cache: "no-store" });
  if (!res.ok) {
    throw new Error(`${url} -> ${res.status}`);
  }
  return (await res.json()) as T;
}

const fetchers: Record<Provider, () => Promise<ModelId[]>> = {
  async openai() {
    const key = process.env.OPENAI_API_KEY;
    if (!key) throw new Error("OPENAI_API_KEY not set");
    const { data } = await getJson<{ data: { id: string; created: number }[] }>(
      "https://api.openai.com/v1/models",
      { Authorization: `Bearer ${key}` }
    );
    return data
      // gpt-<version>[-<variant>], no dated snapshots
      .filter(({ id }) => /^gpt-\d+(\.\d+)?(-[a-z]+)?$/.test(id))
      .filter(({ id }) => !EXCLUDED.test(id))
      .sort((a, b) => b.created - a.created)
      .map(({ id }) => id);
  },

  async anthropic() {
    const key = process.env.ANTHROPIC_API_KEY;
    if (!key) throw new Error("ANTHROPIC_API_KEY not set");
    const { data } = await getJson<{ data: { id: string }[] }>(
      "https://api.anthropic.com/v1/models?limit=100",
      { "x-api-key": key, "anthropic-version": "2023-06-01" }
    );
    // already sorted newest first
    return data
      .map(({ id }) => id)
      .filter((id) => id.startsWith("claude-") && !EXCLUDED.test(id));
  },

  async gemini() {
    const key = process.env.GOOGLE_GENERATIVE_AI_API_KEY;
    if (!key) throw new Error("GOOGLE_GENERATIVE_AI_API_KEY not set");
    const { models } = await getJson<{
      models: { name: string; supportedGenerationMethods?: string[] }[];
    }>(
      "https://generativelanguage.googleapis.com/v1beta/models?pageSize=1000",
      { "x-goog-api-key": key }
    );
    return models
      .filter((m) => m.supportedGenerationMethods?.includes("generateContent"))
      .map((m) => m.name.replace(/^models\//, ""))
      .filter((id) => id.startsWith("gemini-") && !EXCLUDED.test(id))
      .sort((a, b) => versionOf(b) - versionOf(a));
  },
};

/** Version number embedded in an id, e.g. "gpt-6.2-sol" -> 6.2, "claude-opus-4-5" -> 4.5 */
const versionOf = (id: string) =>
  Number(id.match(/(\d+)(?:[.-](\d)(?!\d))?/)?.slice(1, 3).join(".") ?? 0) || 0;

/**
 * Model "family" = id without its version, e.g.
 * gpt-6.2-sol -> "gpt-sol", claude-opus-4-8 -> "claude-opus",
 * gemini-3.5-flash-lite -> "gemini-flash-lite". Dated snapshots are dropped.
 */
const familyOf = (id: string) =>
  id
    .replace(/-\d{8}$/, "")
    .replace(/-\d+(\.\d+)?(?=-|$)/g, "")
    .replace(/-\d+(?=-|$)/g, "");

/** Keeps only the newest model of each family (input must be newest-first). */
function newestPerFamily(ids: ModelId[]) {
  const seen = new Set<string>();
  return ids.filter((id) => {
    const family = familyOf(id);
    if (seen.has(family)) return false;
    seen.add(family);
    return true;
  });
}

/**
 * Default first = newest model of the preferred default's family
 * (e.g. a newer "gpt-…-mini" replaces gpt-5.4-mini), then the newest of each family.
 */
function shape(provider: Provider, live: ModelId[]): ModelId[] {
  live = newestPerFamily(live);
  const preferredFamily = familyOf(FALLBACK_MODELS[provider][0]);
  const preferred = live.find((id) => familyOf(id) === preferredFamily);
  const ordered = preferred
    ? [preferred, ...live.filter((id) => id !== preferred)]
    : live;
  return ordered.slice(0, MAX_MODELS);
}

// A thrown error is NOT cached, so a failed fetch is retried on the next call
// instead of being stuck for a month.
const getCachedProviderModels = unstable_cache(
  async (provider: Provider) => {
    const models = shape(provider, await fetchers[provider]());
    if (!models.length) {
      throw new Error(`No usable ${provider} models returned`);
    }
    return models;
  },
  ["provider-models"],
  { revalidate: REFRESH_INTERVAL, tags: ["models"] }
);

export async function getAvailableModels(): Promise<AvailableModels> {
  const entries = await Promise.all(
    PROVIDERS.map(async (provider) => {
      try {
        return [provider, await getCachedProviderModels(provider)] as const;
      } catch (error) {
        if (process.env.NODE_ENV !== "production") {
          console.warn(`[models] using fallback for ${provider}:`, error);
        }
        return [provider, FALLBACK_MODELS[provider]] as const;
      }
    })
  );
  return Object.fromEntries(entries) as AvailableModels;
}
