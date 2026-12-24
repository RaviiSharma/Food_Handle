import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

const pushMock = vi.fn();
const replaceMock = vi.fn();
let currentSearchParams = new URLSearchParams();

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: pushMock, replace: replaceMock }),
  usePathname: () => "/menu",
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
import { CartProvider } from "@/context/CartContext";
import MenuView from "@/components/MenuView";
import OrderCheckoutView from "@/components/OrderCheckoutView";
import OrderStatusView from "@/components/OrderStatusView";

const mockApi = api as unknown as {
  get: ReturnType<typeof vi.fn>;
  post: ReturnType<typeof vi.fn>;
};

const SAMPLE_MENU = [
  { _id: "1", name: "Masala Dosa", category: "South Indian", price: 100, description: "Crispy dosa", image: "https://example.com/dosa.jpg" },
  { _id: "2", name: "Paneer Tikka", category: "Paneer", price: 180, description: "Grilled paneer", image: "javascript:alert(1)" },
];

beforeEach(() => {
  vi.clearAllMocks();
  currentSearchParams = new URLSearchParams();
});

describe("MenuView", () => {
  it("loads menu, shows QR table badge, filters by search/category, and adds to cart", async () => {
    const user = userEvent.setup();
    currentSearchParams = new URLSearchParams("table=4");
    mockApi.get.mockResolvedValueOnce({ data: { data: SAMPLE_MENU } });

    render(
      <CartProvider>
        <MenuView />
      </CartProvider>,
    );

    await screen.findByText("Masala Dosa");
    expect(screen.getByText(/Table 4/)).toBeInTheDocument();
    // Unsafe image URL should be dropped rather than rendered as <img src="javascript:...">
    expect(screen.queryByAltText("Paneer Tikka")).not.toBeInTheDocument();
    // Legacy "Paneer" item shows Paneer tag and maps under Starters
    expect(screen.getByText("Paneer")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Starters" }));
    expect(screen.queryByText("Masala Dosa")).not.toBeInTheDocument();
    expect(screen.getByText("Paneer Tikka")).toBeInTheDocument();
    expect(replaceMock).toHaveBeenCalledWith("/menu?table=4&category=Starters", { scroll: false });

    await user.type(screen.getByLabelText("Search menu"), "xyz-missing");
    expect(screen.getByText("No food found")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "View All Food" }));
    expect(screen.getByText("Masala Dosa")).toBeInTheDocument();

    await user.click(screen.getAllByRole("button", { name: "+ Add" })[0]);
    expect(screen.getByRole("link", { name: /1 item/i })).toBeInTheDocument();
  });

  it("shows API error gracefully when menu fails to load", async () => {
    mockApi.get.mockRejectedValueOnce(new Error("network"));
    render(
      <CartProvider>
        <MenuView />
      </CartProvider>,
    );
    expect(await screen.findByRole("alert")).toHaveTextContent("Unable to load menu");
  });
});

describe("OrderCheckoutView", () => {
  it("shows empty cart state when no items", () => {
    render(
      <CartProvider>
        <OrderCheckoutView />
      </CartProvider>,
    );
    expect(screen.getByText("Your cart is empty")).toBeInTheDocument();
  });

  it("validates table number range and submits valid order storing tracking token", async () => {
    const user = userEvent.setup();
    localStorage.setItem(
      "foodCenterCart",
      JSON.stringify({ "1": { ...SAMPLE_MENU[0], quantity: 2 } }),
    );
    mockApi.post.mockResolvedValueOnce({
      data: { trackingToken: "a".repeat(64) },
    });

    render(
      <CartProvider>
        <OrderCheckoutView />
      </CartProvider>,
    );

    const tableInput = await screen.findByLabelText("Table Number");
    await user.type(tableInput, "99");
    await user.click(screen.getByRole("button", { name: /Place Order/i }));
    expect(screen.getByRole("alert")).toHaveTextContent("Table number must be between 1 and 10.");
    expect(mockApi.post).not.toHaveBeenCalled();

    await user.clear(tableInput);
    await user.type(tableInput, "5");
    await user.click(screen.getByRole("button", { name: /Place Order/i }));

    await waitFor(() => {
      expect(mockApi.post).toHaveBeenCalledWith("/orders", {
        tableNumber: 5,
        items: [{ menuItem: "1", quantity: 2 }],
      });
    });
    expect(localStorage.getItem("foodCenterOrderTrackingToken")).toBe("a".repeat(64));
    expect(pushMock).toHaveBeenCalledWith("/order-status");
  });
});

describe("OrderStatusView", () => {
  it("handles missing tracking token", async () => {
    render(<OrderStatusView />);
    expect(await screen.findByText(/no saved order to track/i)).toBeInTheDocument();
  });

  it("renders progress steps for active order and handles cancelled state", async () => {
    localStorage.setItem("foodCenterOrderTrackingToken", "b".repeat(64));
    mockApi.get.mockResolvedValueOnce({
      data: { data: { status: "preparing", tableNumber: 3 } },
    });
    const { unmount } = render(<OrderStatusView />);
    expect(await screen.findByRole("heading", { name: /Preparing/i })).toBeInTheDocument();
    expect(screen.getAllByText("Table 3").length).toBeGreaterThan(0);
    expect(screen.getByRole("list", { name: "Order progress" })).toBeInTheDocument();
    unmount();

    mockApi.get.mockResolvedValueOnce({
      data: { data: { status: "cancelled", tableNumber: null } },
    });
    render(<OrderStatusView />);
    expect(await screen.findByRole("heading", { name: /Cancelled/i })).toBeInTheDocument();
    expect(screen.queryByRole("list", { name: "Order progress" })).not.toBeInTheDocument();
  });
});
