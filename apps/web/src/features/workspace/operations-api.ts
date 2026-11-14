import type { OperationsPage } from "@girvii/contracts";
import { useEffect, useState } from "react";

import { apiClient } from "../../lib/api-client.js";

export function useDebounced<T>(value: T, delay = 250) {
  const [result, setResult] = useState(value);
  useEffect(() => {
    const timeout = window.setTimeout(() => setResult(value), delay);
    return () => window.clearTimeout(timeout);
  }, [value, delay]);
  return result;
}

export function recordsPath(shopId: string, path: string) {
  return "/api/v1/shops/" + encodeURIComponent(shopId) + "/" + path;
}

export async function getRecords<T>(shopId: string, path: string, signal?: AbortSignal) {
  const response = await apiClient.get<{ data: T }>(recordsPath(shopId, path), { signal });
  return response.data.data;
}

export async function listRecords<T>(
  shopId: string,
  resource: string,
  q: string,
  page: number,
  signal?: AbortSignal,
  customerId?: string,
  extraParams?: Record<string, string | undefined>,
) {
  const response = await apiClient.get<{ data: OperationsPage<T> }>(recordsPath(shopId, resource), {
    params: { q, page, customerId, ...extraParams },
    signal,
  });
  return response.data.data;
}
