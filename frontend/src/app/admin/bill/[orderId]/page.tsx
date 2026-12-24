import type { Metadata } from "next";
import AdminGuard from "@/components/AdminGuard";
import InvoiceView from "@/components/InvoiceView";

export const metadata: Metadata = {
  title: "Generate Bill",
};

export default async function AdminBillPage({
  params,
}: {
  params: Promise<{ orderId: string }>;
}) {
  const { orderId } = await params;
  return (
    <AdminGuard>
      <InvoiceView orderId={orderId} />
    </AdminGuard>
  );
}
