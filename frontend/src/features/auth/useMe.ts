import { useQuery } from "@tanstack/react-query";
import api, { type ApiEnvelope } from "../../lib/api";
import { getAccessToken, setStoredUser } from "../../lib/auth";
import type { AuthUser } from "../../types";

export function useMe() {
  const token = getAccessToken();
  
  return useQuery({
    queryKey: ["me"],
    enabled: !!token,
    queryFn: async () => {
      const response = await api.get<ApiEnvelope<AuthUser>>("/api/v1/auth/me");
      setStoredUser(response.data.data);
      return response.data.data;
    },
  });
}
