import type { Provider } from "./types";

export type ModelId = string;
export type AvailableModels = Record<Provider, ModelId[]>;

/**
 * Built-in model lists (first entry = preferred default for that provider).
 * Used until the live lists are loaded, and whenever a provider's
 * model list can't be fetched. Verified against the providers on 2026-12-20.
 */
export const FALLBACK_MODELS: AvailableModels = {
  openai: [
    "gpt-5.4-mini",
    "gpt-5.4-nano",
    "gpt-5.5",
    "gpt-6-luna",
    "gpt-6.1-terra",
    "gpt-6.2-sol",
    "gpt-6.3-astra",
  ],
  anthropic: [
    "claude-haiku-5-5",
    "claude-sonnet-5-5",
    "claude-opus-5-5",
    "claude-fable-5-2",
    "claude-haiku-4-5-20251001",
  ],
  gemini: [
    "gemini-3.8-flash",
    "gemini-3.6-flash",
    "gemini-3.5-flash-lite",
    "gemini-helium",
    "gemini-4-neon",
    "gemini-4-carbon",
  ],
};

export const PROVIDERS = Object.keys(FALLBACK_MODELS) as Provider[];

export const getDefaultModel = (
  provider: Provider,
  models: AvailableModels = FALLBACK_MODELS
): ModelId => models[provider][0] ?? FALLBACK_MODELS[provider][0];

export const isProviderModel = (
  provider: Provider,
  modelId: string | null | undefined,
  models: AvailableModels = FALLBACK_MODELS
): modelId is ModelId => !!modelId && models[provider].includes(modelId);
