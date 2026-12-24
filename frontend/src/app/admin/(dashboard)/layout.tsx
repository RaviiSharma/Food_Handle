import AdminGuard from "@/components/AdminGuard";
import { AdminDashboardProvider } from "@/components/AdminDashboardContext";

export default function AdminDashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <AdminGuard>
      <AdminDashboardProvider>{children}</AdminDashboardProvider>
    </AdminGuard>
  );
}
