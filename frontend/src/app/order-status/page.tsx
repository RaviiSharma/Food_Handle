import type { Metadata } from "next";
import OrderStatusView from "@/components/OrderStatusView";

export const metadata: Metadata = {
  title: "Order Status",
};

export default function OrderStatusPage() {
  return <OrderStatusView />;
}
