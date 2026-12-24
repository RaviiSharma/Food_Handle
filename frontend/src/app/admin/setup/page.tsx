import type { Metadata } from "next";
import AdminSetupView from "@/components/AdminSetupView";

export const metadata: Metadata = {
  title: "Admin Setup",
};

export default function AdminSetupPage() {
  return <AdminSetupView />;
}
