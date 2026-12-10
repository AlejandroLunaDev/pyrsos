"use client";

import { ErrorState } from "@/shared/ui/error-state";

export default function TeamError({ retry }: { error: unknown; retry: () => void }) {
  return <ErrorState retry={retry} />;
}
