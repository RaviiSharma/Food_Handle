"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import type { ApiEnvelope } from "@/types";
import api from "@/lib/api";
import { STORAGE_KEYS } from "@/lib/constants";
import { readStorage } from "@/lib/storage";
import LoadingState from "./LoadingState";

export default function AdminEntryView() {
  const router = useRouter();

  useEffect(() => {
    let active = true;

    async function checkAccess() {
      const token = readStorage(STORAGE_KEYS.ADMIN_TOKEN);
      if (token) {
        router.replace("/admin/orders");
        return;
      }

      try {
        const response = await api.get<ApiEnvelope<never>>("/auth/setup-status");
        if (!active) return;
        router.replace(
          response.data?.setupRequired === true
            ? "/admin/setup"
            : "/admin/login",
        );
      } catch {
        if (!active) return;
        router.replace("/admin/login");
      }
    }

    void checkAccess();
    return () => {
      active = false;
    };
  }, [router]);

  return <LoadingState fullPage title="Checking admin access..." />;
}
