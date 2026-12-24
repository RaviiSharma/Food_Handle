import type { Metadata } from "next";
import OrderCheckoutView from "@/components/OrderCheckoutView";

export const metadata: Metadata = {
  title: "Your Order",
};

export default function OrderPage() {
  return <OrderCheckoutView />;
}
