import type { Metadata } from "next";
import AdminMenuView from "@/components/AdminMenuView";

export const metadata: Metadata = {
  title: "Menu Management",
};

export default function AdminMenuPage() {
  return <AdminMenuView />;
}
