import type { Metadata } from "next";
import AdminGuard from "@/components/AdminGuard";
import InvoiceView from "@/components/InvoiceView";

export const metadata: Metadata = {
  title: "Invoice",
};

export default async function AdminInvoicePage({
  params,
}: {
  params: Promise<{ invoiceId: string }>;
}) {
  const { invoiceId } = await params;
  return (
    <AdminGuard>
      <InvoiceView invoiceId={invoiceId} />
    </AdminGuard>
  );
}
