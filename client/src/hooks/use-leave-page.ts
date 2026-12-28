import { useRouter } from "next/navigation";
import { useTransition } from "react";

export function useLeavePage() {
  const router = useRouter();
  const [isLeaving, startLeaving] = useTransition();
  return {
    isLeaving,
    leaveTo: (href: string) => startLeaving(() => router.replace(href)),
  };
}
