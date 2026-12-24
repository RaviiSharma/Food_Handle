import { describe, expect, it, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { CartProvider, useCart } from "@/context/CartContext";
import AlertBanner from "@/components/AlertBanner";
import ConfirmDialog from "@/components/ConfirmDialog";
import EmptyState from "@/components/EmptyState";
import QuantityStepper from "@/components/QuantityStepper";
import StatusPicker from "@/components/StatusPicker";

function CartHarness() {
  const { cartItems, totalItems, totalAmount, tableNumber, setTableNumber, addItem, decreaseItem, removeItem, clearCart } = useCart();
  const sample = { _id: "m1", name: "Masala Dosa", category: "South Indian", price: 100 };

  return (
    <div>
      <span data-testid="count">{totalItems}</span>
      <span data-testid="total">{totalAmount}</span>
      <span data-testid="table">{tableNumber}</span>
      <span data-testid="items">{cartItems.length}</span>
      <button type="button" onClick={() => addItem(sample)}>Add</button>
      <button type="button" onClick={() => decreaseItem(sample)}>Dec</button>
      <button type="button" onClick={() => removeItem("m1")}>Rem</button>
      <button type="button" onClick={clearCart}>Clear</button>
      <button type="button" onClick={() => setTableNumber("7")}>SetTable</button>
      <button type="button" onClick={() => setTableNumber("")}>ClearTable</button>
    </div>
  );
}

describe("CartContext", () => {
  it("adds, increments, decrements to removal, clears, and persists table number", async () => {
    const user = userEvent.setup();
    render(
      <CartProvider>
        <CartHarness />
      </CartProvider>,
    );

    await user.click(screen.getByRole("button", { name: "Add" }));
    await user.click(screen.getByRole("button", { name: "Add" }));
    expect(screen.getByTestId("count")).toHaveTextContent("2");
    expect(screen.getByTestId("total")).toHaveTextContent("200");

    await user.click(screen.getByRole("button", { name: "Dec" }));
    expect(screen.getByTestId("count")).toHaveTextContent("1");

    await user.click(screen.getByRole("button", { name: "Dec" }));
    expect(screen.getByTestId("items")).toHaveTextContent("0");

    await user.click(screen.getByRole("button", { name: "Add" }));
    await user.click(screen.getByRole("button", { name: "Rem" }));
    expect(screen.getByTestId("count")).toHaveTextContent("0");

    await user.click(screen.getByRole("button", { name: "Add" }));
    await user.click(screen.getByRole("button", { name: "Clear" }));
    expect(screen.getByTestId("count")).toHaveTextContent("0");

    await user.click(screen.getByRole("button", { name: "SetTable" }));
    expect(localStorage.getItem("foodCenterTable")).toBe("7");
    await user.click(screen.getByRole("button", { name: "ClearTable" }));
    expect(localStorage.getItem("foodCenterTable")).toBeNull();
  });

  it("throws when useCart is used outside CartProvider", () => {
    const consoleSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    expect(() => render(<CartHarness />)).toThrow("useCart must be used inside CartProvider");
    consoleSpy.mockRestore();
  });
});

describe("Shared UI components", () => {
  it("AlertBanner renders error/warning roles, hides when empty, and dismisses", async () => {
    const user = userEvent.setup();
    const onDismiss = vi.fn();
    const { rerender } = render(<AlertBanner message="" />);
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();

    rerender(<AlertBanner message="Boom" onDismiss={onDismiss} />);
    expect(screen.getByRole("alert")).toHaveTextContent("Boom");
    await user.click(screen.getByRole("button", { name: "Dismiss message" }));
    expect(onDismiss).toHaveBeenCalledOnce();

    rerender(<AlertBanner message="Heads up" variant="warning" />);
    expect(screen.getByRole("status")).toHaveTextContent("Heads up");
  });

  it("QuantityStepper triggers decrease and increase callbacks", async () => {
    const user = userEvent.setup();
    const onDec = vi.fn();
    const onInc = vi.fn();
    render(<QuantityStepper name="Idli" quantity={3} onDecrease={onDec} onIncrease={onInc} />);
    await user.click(screen.getByRole("button", { name: "Decrease Idli" }));
    await user.click(screen.getByRole("button", { name: "Increase Idli" }));
    expect(onDec).toHaveBeenCalledOnce();
    expect(onInc).toHaveBeenCalledOnce();
  });

  it("EmptyState renders icon, title, description, and action", () => {
    render(
      <EmptyState
        icon="package"
        title="Nothing here"
        description="Check back later"
        action={<button type="button">Reload</button>}
      />,
    );
    expect(screen.getByText("Nothing here")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Reload" })).toBeInTheDocument();
  });

  it("StatusPicker opens native dialog, selects a new status, and skips no-op reselect", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<StatusPicker value="new" title="Table 3" onChange={onChange} />);

    await user.click(screen.getByRole("button", { name: /Change status for Table 3/i }));
    const dialog = screen.getByRole("dialog");
    expect(dialog).toHaveAttribute("open");

    await user.click(within(dialog).getByRole("button", { name: /New/i }));
    expect(onChange).not.toHaveBeenCalled();

    await user.click(screen.getByRole("button", { name: /Change status for Table 3/i }));
    await user.click(within(dialog).getByRole("button", { name: /Preparing/i }));
    expect(onChange).toHaveBeenCalledWith("preparing");
  });

  it("StatusPicker disables opening when locked (billed)", () => {
    render(<StatusPicker value="completed" title="Table 1" disabled onChange={vi.fn()} />);
    expect(screen.getByRole("button")).toBeDisabled();
  });

  it("ConfirmDialog opens and invokes confirm/cancel callbacks", async () => {
    const user = userEvent.setup();
    const onConfirm = vi.fn();
    const onCancel = vi.fn();
    render(
      <ConfirmDialog
        open
        title="Delete order?"
        message="This cannot be undone."
        onConfirm={onConfirm}
        onCancel={onCancel}
      />,
    );
    expect(screen.getByRole("dialog")).toHaveAttribute("open");
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    await user.click(screen.getByRole("button", { name: "Delete" }));
    expect(onCancel).toHaveBeenCalledOnce();
    expect(onConfirm).toHaveBeenCalledOnce();
  });
});
