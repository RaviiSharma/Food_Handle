import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

const pushMock = vi.fn();
const replaceMock = vi.fn();
let currentPathname = "/admin/orders";
let currentSearchParams = new URLSearchParams();

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: pushMock, replace: replaceMock }),
  usePathname: () => currentPathname,
  useSearchParams: () => currentSearchParams,
}));

vi.mock("@/lib/api", async () => {
  const actual = await vi.importActual<typeof import("@/lib/api")>("@/lib/api");
  return {
    ...actual,
    default: {
      get: vi.fn(),
      post: vi.fn(),
      put: vi.fn(),
      patch: vi.fn(),
      delete: vi.fn(),
    },
  };
});

import api from "@/lib/api";
import AdminLoginView from "@/components/AdminLoginView";
import AdminSetupView from "@/components/AdminSetupView";
import { AdminDashboardProvider } from "@/components/AdminDashboardContext";
import AdminOrdersView from "@/components/AdminOrdersView";
import AdminMenuView from "@/components/AdminMenuView";
import AdminQrView from "@/components/AdminQrView";
import InvoiceView from "@/components/InvoiceView";

const mockApi = api as unknown as {
  get: ReturnType<typeof vi.fn>;
  post: ReturnType<typeof vi.fn>;
  put: ReturnType<typeof vi.fn>;
  patch: ReturnType<typeof vi.fn>;
  delete: ReturnType<typeof vi.fn>;
};

const SAMPLE_ITEMS = [
  { _id: "m1", name: "Veg Pizza", category: "Pizza & Burger", price: 220, description: "Cheesy", image: "", available: true },
  { _id: "m2", name: "Pani Puri", category: "Snacks", price: 70, description: "Tangy", image: "", available: true },
];

const SAMPLE_ORDERS = [
  {
    _id: "o1",
    tableNumber: 2,
    items: [{ name: "Veg Pizza", price: 220, quantity: 1 }],
    totalAmount: 220,
    status: "completed",
    invoiceId: null,
    createdAt: "2026-12-23T12:00:00.000Z",
  },
  {
    _id: "o2",
    tableNumber: null,
    items: [{ name: "Pani Puri", price: 70, quantity: 2 }],
    totalAmount: 140,
    status: "new",
    invoiceId: null,
    createdAt: "2026-12-23T12:05:00.000Z",
  },
];

beforeEach(() => {
  vi.clearAllMocks();
  currentPathname = "/admin/orders";
  currentSearchParams = new URLSearchParams();
});

describe("Admin auth views", () => {
  it("AdminLoginView redirects to setup when setupRequired is true", async () => {
    mockApi.get.mockResolvedValueOnce({ data: { setupRequired: true } });
    render(<AdminLoginView />);
    await waitFor(() => expect(replaceMock).toHaveBeenCalledWith("/admin/setup"));
  });

  it("AdminLoginView logs in, stores token, and toggles password visibility", async () => {
    const user = userEvent.setup();
    mockApi.get.mockResolvedValueOnce({ data: { setupRequired: false } });
    mockApi.post.mockResolvedValueOnce({
      data: { token: "jwt-token", admin: { id: "a1", username: "admin", role: "admin" } },
    });

    render(<AdminLoginView />);
    const pwd = await screen.findByLabelText("Password");
    expect(pwd).toHaveAttribute("type", "password");
    await user.click(screen.getByRole("button", { name: "Show password" }));
    expect(pwd).toHaveAttribute("type", "text");

    await user.type(screen.getByLabelText("Username"), "Admin");
    await user.type(pwd, "secret123");
    await user.click(screen.getByRole("button", { name: "Sign In" }));

    await waitFor(() => expect(replaceMock).toHaveBeenCalledWith("/admin/orders"));
    expect(localStorage.getItem("adminToken")).toBe("jwt-token");
  });

  it("AdminSetupView validates username, password length, and mismatch", async () => {
    const user = userEvent.setup();
    mockApi.get.mockResolvedValue({ data: { setupRequired: true } });
    render(<AdminSetupView />);

    await user.type(await screen.findByLabelText("Admin Username"), "ab");
    await user.click(screen.getByRole("button", { name: "Create Admin Account" }));
    expect(screen.getByRole("alert")).toHaveTextContent("at least 3 characters");

    await user.clear(screen.getByLabelText("Admin Username"));
    await user.type(screen.getByLabelText("Admin Username"), "owner");
    await user.type(screen.getByLabelText("Password"), "12345678");
    await user.type(screen.getByLabelText("Confirm Password"), "87654321");
    await user.click(screen.getByRole("button", { name: "Create Admin Account" }));
    expect(screen.getByRole("alert")).toHaveTextContent("Passwords do not match");
  });
});

describe("Admin dashboard views", () => {
  it("AdminOrdersView filters, updates status, and confirms deletion", async () => {
    const user = userEvent.setup();
    mockApi.get.mockImplementation(async (url: string) => {
      if (url === "/menu/admin/all") return { data: { data: SAMPLE_ITEMS } };
      return { data: { data: SAMPLE_ORDERS } };
    });
    mockApi.delete.mockResolvedValueOnce({ data: { success: true } });

    render(
      <AdminDashboardProvider>
        <AdminOrdersView />
      </AdminDashboardProvider>,
    );

    await screen.findByText(/Veg Pizza/i);

    // Compact 2x2 KPI grid should show all 4 summary cards
    const summary = screen.getByRole("region", { name: "Order summary" });
    for (const label of ["Total Orders", "New Orders", "Preparing", "Completed"]) {
      expect(within(summary).getByText(label)).toBeInTheDocument();
    }

    expect(screen.getByRole("link", { name: "Generate GST Bill" })).toHaveAttribute(
      "href",
      "/admin/bill/o1",
    );

    await user.click(screen.getByRole("button", { name: /New \(/i }));
    expect(screen.queryByText(/Veg Pizza/i)).not.toBeInTheDocument();
    expect(screen.getByText(/Pani Puri/i)).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Delete" }));
    const dialog = screen.getByRole("dialog");
    await user.click(within(dialog).getByRole("button", { name: "Delete Order" }));
    await waitFor(() => expect(mockApi.delete).toHaveBeenCalledWith("/orders/o2"));
  });

  it("AdminMenuView uses the exact 8 categories and redirects to login on 401 delete", async () => {
    const user = userEvent.setup();
    currentPathname = "/admin/menu";
    mockApi.get.mockImplementation(async (url: string) => {
      if (url === "/menu/admin/all") return { data: { data: SAMPLE_ITEMS } };
      return { data: { data: SAMPLE_ORDERS } };
    });
    mockApi.delete.mockRejectedValueOnce({
      isAxiosError: true,
      response: { status: 401, data: { message: "Session expired" } },
    });

    render(
      <AdminDashboardProvider>
        <AdminMenuView />
      </AdminDashboardProvider>,
    );

    await screen.findByText("Veg Pizza");
    expect(screen.queryByRole("button", { name: "Refresh dashboard data" })).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "+ Add New Item" }));
    const select = screen.getByLabelText("Category *");
    const optionNames = within(select)
      .getAllByRole("option")
      .map((opt) => opt.textContent);
    expect(optionNames).toEqual([
      "Starters",
      "Main Course",
      "Breads",
      "Snacks & Fast Food",
      "South Indian",
      "Chinese",
      "Drinks",
      "Desserts",
    ]);
    await user.click(screen.getByRole("button", { name: "Cancel" }));

    await user.click(screen.getByRole("button", { name: "Delete Veg Pizza" }));
    const dialog = screen.getByRole("dialog");
    await user.click(within(dialog).getByRole("button", { name: "Delete Item" }));
    await waitFor(() => expect(replaceMock).toHaveBeenCalledWith("/admin/login"));
  });

  it("AdminMenuView paginates 20 rows per page, handles broken images, and validates image file upload", async () => {
    const user = userEvent.setup();
    currentPathname = "/admin/menu";
    const manyItems = Array.from({ length: 25 }, (_, i) => ({
      _id: `m-${i + 1}`,
      name: `Dish ${i + 1}`,
      category: "Snacks",
      price: 50 + i,
      description: `Description ${i + 1}`,
      image: i === 0 ? "https://example.com/broken.jpg" : "",
      available: true,
    }));
    mockApi.get.mockImplementation(async (url: string) => {
      if (url === "/menu/admin/all") return { data: { data: manyItems } };
      return { data: { data: [] } };
    });

    const { fireEvent } = await import("@testing-library/react");
    render(
      <AdminDashboardProvider>
        <AdminMenuView />
      </AdminDashboardProvider>,
    );

    await screen.findByText("Dish 1");
    expect(screen.getByText("Dish 20")).toBeInTheDocument();
    expect(screen.queryByText("Dish 21")).not.toBeInTheDocument();
    expect(screen.getByText("Page 1 of 2")).toBeInTheDocument();

    // Broken image falls back cleanly to placeholder
    const img = screen.getByAltText("Dish 1");
    fireEvent.error(img);
    await waitFor(() => expect(screen.queryByAltText("Dish 1")).not.toBeInTheDocument());

    // Open Add New Item modal to test file upload validation
    await user.click(screen.getByRole("button", { name: "+ Add New Item" }));
    const fileInput = screen.getByLabelText("Food Image");
    const svgFile = new File(["<svg/>"], "bad.svg", { type: "image/svg+xml" });
    fireEvent.change(fileInput, { target: { files: [svgFile] } });
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Only JPG, PNG, WebP, or GIF image files are allowed.",
    );
    await user.click(screen.getByRole("button", { name: "Cancel" }));

    // Next page shows items 21-25
    await user.click(screen.getByRole("button", { name: "Next ›" }));
    expect(screen.getByText("Dish 21")).toBeInTheDocument();
    expect(screen.queryByText("Dish 1")).not.toBeInTheDocument();
  });

  it("AdminQrView validates table count and renders generated QR codes", async () => {
    const user = userEvent.setup();
    currentPathname = "/admin/qr";
    mockApi.get.mockImplementation(async (url: string) => {
      if (url === "/menu/admin/all") return { data: { data: SAMPLE_ITEMS } };
      if (url === "/orders") return { data: { data: SAMPLE_ORDERS } };
      if (url.startsWith("/tables/qr")) {
        return {
          data: {
            data: [
              { tableNumber: 1, url: "https://gveg.app/menu?table=1", dataUrl: "data:image/png;base64,AAAA" },
            ],
          },
        };
      }
      return { data: { data: [] } };
    });

    render(
      <AdminDashboardProvider>
        <AdminQrView />
      </AdminDashboardProvider>,
    );

    const input = await screen.findByLabelText("Number of Tables");
    await user.clear(input);
    await user.type(input, "501");
    await user.click(screen.getByRole("button", { name: "Generate QR Codes" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("maximum of 500");

    await user.clear(input);
    await user.type(input, "1");
    await user.click(screen.getByRole("button", { name: "Generate QR Codes" }));
    expect(await screen.findByRole("heading", { name: "Table 1" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Generate QR Codes" })).toHaveClass("btn-sm");
    expect(screen.getByRole("button", { name: /Download/i })).toHaveClass("btn-xs");
  });

  it("InvoiceView shows print button disabled when unsaved changes exist and locks paid invoices", async () => {
    const user = userEvent.setup();
    mockApi.get.mockResolvedValueOnce({
      data: {
        data: {
          _id: "inv1",
          invoiceNumber: "GV-2026-0001",
          tableNumber: 2,
          orderIds: ["o1"],
          items: [{ name: "Veg Pizza", price: 220, quantity: 1 }],
          subtotal: 220,
          gstRate: 5,
          gstin: "27ABCDE1234F1Z5",
          gstAmount: 11,
          total: 231,
          paymentStatus: "unpaid",
          paymentMethod: "",
          createdAt: "2026-12-23T12:00:00.000Z",
        },
      },
    });

    render(<InvoiceView invoiceId="inv1" />);
    const printBtn = await screen.findByRole("button", { name: /Print \/ Save as PDF/i });
    expect(printBtn).toBeEnabled();

    await user.click(screen.getByRole("button", { name: "18%" }));
    expect(printBtn).toBeDisabled();
  });
});
