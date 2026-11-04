import type { HealthResponse } from "@girvii/contracts";
import { useQuery } from "@tanstack/react-query";

import { apiClient } from "../lib/api-client.js";

export function useHealth() {
  return useQuery<HealthResponse>({
    queryKey: ["health"],
    queryFn: async () => {
      const { data } = await apiClient.get<HealthResponse>("/health");
      return data;
    },
    retry: 1,
    refetchInterval: 30000,
  });
}
