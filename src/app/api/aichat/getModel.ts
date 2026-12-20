import { openai, createOpenAI } from "@ai-sdk/openai";
import { type LanguageModel, wrapLanguageModel } from "ai";
import { anthropic, createAnthropic } from "@ai-sdk/anthropic";
import { type Provider } from "../../types";
import { createGoogleGenerativeAI } from "@ai-sdk/google";
import {
  type AvailableModels,
  getDefaultModel,
  isProviderModel,
} from "../../models";

export type GetModelParams = {
  provider?: Provider;
  modelId?: string;
  apiKey?: string;
  /** Currently offered models (live list); defaults to the built-in list */
  models?: AvailableModels;
};

/**
 * AI SDK v4 always sends `temperature: 0` when none is set,
 * which newer models (Claude 5.x, GPT-6.x) reject. We never set one,
 * so drop it and let each provider use its own default.
 */
const withoutDefaultTemperature = (model: LanguageModel): LanguageModel =>
  wrapLanguageModel({
    model,
    middleware: {
      transformParams: async ({ params }) => ({
        ...params,
        temperature: undefined,
      }),
    },
  });

export function getModel({
  provider = "openai",
  modelId,
  apiKey,
  models,
}: GetModelParams): LanguageModel {
  // fall back to the provider's default for unknown/retired ids (e.g. stale localStorage)
  const id = isProviderModel(provider, modelId, models)
    ? modelId
    : getDefaultModel(provider, models);

  return withoutDefaultTemperature(createModel(provider, id, apiKey));
}

function createModel(
  provider: Provider,
  modelId: string,
  apiKey?: string
): LanguageModel {
  switch (provider) {
    case "openai":
      return apiKey ? createOpenAI({ apiKey })(modelId) : openai(modelId);
    case "anthropic":
      return apiKey
        ? createAnthropic({ apiKey })(modelId)
        : anthropic(modelId);
    case "gemini":
      if (!apiKey) {
        throw Error(`Provider ${provider} requires a KEY`);
      }
      return createGoogleGenerativeAI({ apiKey })(
        modelId
      ) as unknown as LanguageModel;
    default:
      return openai(getDefaultModel("openai"));
  }
}
