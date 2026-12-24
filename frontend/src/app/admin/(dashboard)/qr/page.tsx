import type { Metadata } from "next";
import AdminQrView from "@/components/AdminQrView";

export const metadata: Metadata = {
  title: "Table QR Codes",
};

export default function AdminQrPage() {
  return <AdminQrView />;
}
