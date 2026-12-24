"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { STORAGE_KEYS } from "@/lib/constants";
import { readStorage } from "@/lib/storage";
import LoadingState from "./LoadingState";

export default function AdminGuard({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [authorized, setAuthorized] = useState(false);

  useEffect(() => {
    const token = readStorage(STORAGE_KEYS.ADMIN_TOKEN);
    if (!token) {
      router.replace("/admin/login");
      return;
    }
    setAuthorized(true);
  }, [router]);

  if (!authorized) {
    return <LoadingState fullPage title="Checking admin access..." />;
  }

  return <>{children}</>;
}
