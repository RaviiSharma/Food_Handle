import { Suspense } from "react";
import type { Metadata } from "next";
import OrderHistoryView from "@/components/OrderHistoryView";
import LoadingState from "@/components/LoadingState";

export const metadata: Metadata = {
  title: "Order History",
};

export default function AdminHistoryPage() {
  return (
    <Suspense fallback={<LoadingState title="Loading order history..." />}>
      <OrderHistoryView />
    </Suspense>
  );
}
