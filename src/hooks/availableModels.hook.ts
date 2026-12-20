"use client";

import { useEffect, useState } from "react";
import { type AvailableModels, FALLBACK_MODELS } from "../app/models";

// shared across all selector instances: fetched at most once per page load
let request: Promise<AvailableModels> | undefined;

const loadModels = () =>
  (request ??= fetch("/api/models")
    .then((res) => {
      if (!res.ok) throw new Error(`models: ${res.status}`);
      return res.json() as Promise<AvailableModels>;
    })
    .catch(() => {
      request = undefined; // allow a retry on next mount
      return FALLBACK_MODELS;
    }));

/** Live model lists (refreshed server-side monthly); built-in lists until loaded. */
export const useAvailableModels = () => {
  const [models, setModels] = useState<AvailableModels>(FALLBACK_MODELS);

  useEffect(() => {
    let active = true;
    loadModels().then((loaded) => active && setModels(loaded));
    return () => {
      active = false;
    };
  }, []);

  return models;
};
