import { MutationCache, QueryClient } from "@tanstack/react-query";
import { toast } from "react-hot-toast";
import { getErrorMessage } from "../lib/utils";

interface ToastMeta {
  successMessage?: string;
  errorMessage?: string;
  skipSuccessToast?: boolean;
  skipErrorToast?: boolean;
}

function readToastMeta(mutation: unknown): ToastMeta {
  const maybeMutation = mutation as { meta?: unknown; options?: { meta?: unknown } };
  return (maybeMutation.options?.meta ?? maybeMutation.meta ?? {}) as ToastMeta;
}

const mutationCache = new MutationCache({
  onSuccess: (_data, _variables, _context, mutation) => {
    const meta = readToastMeta(mutation);
    if (meta.skipSuccessToast || !meta.successMessage) {
      return;
    }
    toast.success(meta.successMessage);
  },
  onError: (error, _variables, _context, mutation) => {
    const meta = readToastMeta(mutation);
    if (meta.skipErrorToast || !meta.errorMessage) {
      return;
    }
    toast.error(getErrorMessage(error, meta.errorMessage));
  },
});

export const queryClient = new QueryClient({
  mutationCache,
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      refetchOnWindowFocus: false,
    },
  },
});
