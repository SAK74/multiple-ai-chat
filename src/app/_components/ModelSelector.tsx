"use client";

import { type FC, memo } from "react";
import type { ModelId, Provider } from "../types";
import { cn } from "@/src/lib/utils";
import { Select } from "@/src/components/Select";
import { DEFAULT_PROVIDER } from "@/src/_constants";
import { useModel, useProvider } from "@/src/hooks/localStorage.hook";
import { useAvailableModels } from "@/src/hooks/availableModels.hook";
import { getDefaultModel, isProviderModel, PROVIDERS } from "../models";

const DefaultModelSelector: FC<{
  className?: string;
  isActive: boolean;
}> = ({ className, isActive }) => {
  const { provider: storedProvider, setProvider } = useProvider();
  const provider = storedProvider ?? DEFAULT_PROVIDER;
  const { model, setModel } = useModel();
  const models = useAvailableModels();

  return (
    <div className={cn("flex gap-2", className)}>
      <Select
        className="border-none bg-accent dark:bg-accent cursor-pointer"
        optionsClassName="capitalize"
        value={provider}
        options={PROVIDERS}
        onChange={(value) => {
          if (!value) {
            return;
          }
          setProvider(value as Provider);
          setModel(getDefaultModel(value as Provider, models));
        }}
        disabled={!isActive}
        size="xs"
      />

      <Select
        value={
          isProviderModel(provider, model, models)
            ? model
            : getDefaultModel(provider, models)
        }
        onChange={(value) => {
          if (!value) {
            return;
          }

          setModel(value as ModelId);
        }}
        disabled={!isActive}
        options={models[provider]}
        size="xs"
        className="border-none bg-accent dark:bg-accent cursor-pointer"
      />
    </div>
  );
};

export const ModelSelector = memo(DefaultModelSelector);
