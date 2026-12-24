import type { Metadata } from "next";
import AdminLoginView from "@/components/AdminLoginView";

export const metadata: Metadata = {
  title: "Admin Login",
};

export default function AdminLoginPage() {
  return <AdminLoginView />;
}
