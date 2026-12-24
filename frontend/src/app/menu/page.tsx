import { Suspense } from "react";
import type { Metadata } from "next";
import MenuView from "@/components/MenuView";
import LoadingState from "@/components/LoadingState";

export const metadata: Metadata = {
  title: "Menu",
};

export default function MenuPage() {
  return (
    <Suspense fallback={<LoadingState fullPage title="Loading menu..." />}>
      <MenuView />
    </Suspense>
  );
}
