import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

const pushMock = vi.fn();
const replaceMock = vi.fn();
let currentSearchParams = new URLSearchParams();

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: pushMock, replace: replaceMock }),
  usePathname: () => "/admin/history",
  useSearchParams: () => currentSearchParams,
}));

vi.mock("@/lib/api", async () => {
  const actual = await vi.importActual<typeof import("@/lib/api")>("@/lib/api");
  return {
    ...actual,
    default: {
      get: vi.fn(),
    },
  };
});

import api from "@/lib/api";
import AdminEntryView from "@/components/AdminEntryView";
import AdminGuard from "@/components/AdminGuard";
import CustomerHeader from "@/components/CustomerHeader";
import { AdminDashboardProvider } from "@/components/AdminDashboardContext";
import OrderHistoryView from "@/components/OrderHistoryView";

const mockApi = api as unknown as { get: ReturnType<typeof vi.fn> };

beforeEach(() => {
  vi.clearAllMocks();
  currentSearchParams = new URLSearchParams();
});

describe("AdminEntryView & AdminGuard", () => {
  it("redirects logged-in admin directly to /admin/orders", async () => {
    localStorage.setItem("adminToken", "abc");
    render(<AdminEntryView />);
    await waitFor(() => expect(replaceMock).toHaveBeenCalledWith("/admin/orders"));
  });

  it("redirects unauthenticated user to /admin/login in AdminGuard", async () => {
    render(
      <AdminGuard>
        <div>Secret</div>
      </AdminGuard>,
    );
    await waitFor(() => expect(replaceMock).toHaveBeenCalledWith("/admin/login"));
    expect(screen.queryByText("Secret")).not.toBeInTheDocument();
  });

  it("renders protected children when token exists", async () => {
    localStorage.setItem("adminToken", "abc");
    render(
      <AdminGuard>
        <div>Secret Dashboard</div>
      </AdminGuard>,
    );
    expect(await screen.findByText("Secret Dashboard")).toBeInTheDocument();
  });
});

describe("CustomerHeader", () => {
  it("shows Track Order link only when tracking token is stored", async () => {
    const { rerender } = render(<CustomerHeader active="menu" showTrackLink />);
    expect(screen.queryByRole("link", { name: "Track Order" })).not.toBeInTheDocument();

    localStorage.setItem("foodCenterOrderTrackingToken", "token");
    rerender(<CustomerHeader key="with-token" active="menu" showTrackLink />);
    expect(await screen.findByRole("link", { name: "Track Order" })).toBeInTheDocument();
  });
});

describe("OrderHistoryView", () => {
  it("loads KPIs and rows, normalizes invalid page params, and updates sort filter", async () => {
    const user = userEvent.setup();
    currentSearchParams = new URLSearchParams("page=abc");
    mockApi.get.mockImplementation(async (url: string) => {
      if (url.startsWith("/menu/admin/all")) {
        return { data: { data: [{ _id: "m1", name: "Idli", category: "South Indian", price: 80 }] } };
      }
      if (url.startsWith("/orders/history")) {
        return {
          data: {
            data: {
              rows: [
                {
                  orderName: "Idli",
                  date: "2026-12-23T10:00:00.000Z",
                  category: "South Indian",
                  price: 80,
                  qty: 2,
                  amount: 160,
                },
              ],
              kpis: { totalRevenue: 160, totalOrders: 1 },
              totalCount: 1,
              page: 1,
              limit: 20,
              totalPages: 1,
            },
          },
        };
      }
      return { data: { data: [] } };
    });

    render(
      <AdminDashboardProvider>
        <OrderHistoryView />
      </AdminDashboardProvider>,
    );

    expect(await screen.findByText("Idli")).toBeInTheDocument();
    expect(replaceMock).toHaveBeenCalledWith("/admin/history?page=1", { scroll: false });
    expect(screen.getByText("1 matching items")).toBeInTheDocument();

    await user.selectOptions(screen.getByLabelText("Sort by"), "price_desc");
    expect(replaceMock).toHaveBeenCalledWith(expect.stringContaining("sort=price_desc"), {
      scroll: false,
    });
  });
});
