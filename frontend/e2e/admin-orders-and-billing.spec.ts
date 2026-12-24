import { expect, test } from "@playwright/test";
import { installMockBackend, seedAdminSession } from "./helpers/mockBackend";

test.describe("Admin Orders CRUD & GST Billing", () => {
  test("filters orders, updates status, deletes unbilled order, and bills/locks completed orders", async ({
    page,
  }) => {
    const state = await installMockBackend(page);
    await seedAdminSession(page, state);

    await page.goto("/admin/orders");
    await expect(page.locator(".order-card")).toHaveCount(3);
    // Refresh button should be removed
    await expect(
      page.getByRole("button", { name: /refresh dashboard data/i }),
    ).toHaveCount(0);
    // All 7 order status stat cards should render
    await expect(page.locator(".stats-grid .stat-card")).toHaveCount(7);

    // Filter chips
    await page.getByRole("button", { name: "New", exact: true }).click();
    await expect(page.locator(".order-card")).toHaveCount(1);
    await expect(page.locator(".order-card")).toContainText("Guest");

    // UPDATE status via native dialog StatusPicker
    await page.getByRole("button", { name: /Change status for Guest/i }).click();
    const statusDialog = page.getByRole("dialog");
    await expect(statusDialog).toBeVisible();
    await statusDialog.getByRole("button", { name: /Preparing/i }).click();

    await page.getByRole("button", { name: "Preparing", exact: true }).click();
    await expect(page.locator(".order-card")).toHaveCount(1);

    // DELETE unbilled order (cancel then confirm)
    await page.getByRole("button", { name: "Delete" }).click();
    await page.getByRole("dialog").getByRole("button", { name: "Cancel" }).click();
    await expect(page.locator(".order-card")).toHaveCount(1);

    await page.getByRole("button", { name: "Delete" }).click();
    await page.getByRole("dialog").getByRole("button", { name: "Delete Order" }).click();
    await expect(page.getByText("No orders found")).toBeVisible();

    // Switch to Completed & generate combined Table 2 bill
    await page.getByRole("button", { name: "Completed", exact: true }).click();
    await expect(page.locator(".order-card")).toHaveCount(2);
    await page.getByRole("link", { name: "Generate Bill" }).first().click();

    await expect(page).toHaveURL(/\/admin\/bill\/ord-/);
    await expect(page.getByText("Orders to include")).toBeVisible();
    // Both completed orders from Table 2 should be combined (200 + 70 = 270)
    await expect(page.locator(".bill-summary")).toContainText("270.00");

    // Select 5% GST + GSTIN, save unpaid invoice
    await page.getByRole("button", { name: "5%" }).click();
    await page.getByLabel("GSTIN").fill("27ABCDE1234F1Z5");
    await page.getByRole("button", { name: "Generate Bill" }).click();

    await expect(page).toHaveURL(/\/admin\/invoice\/inv-/);
    await expect(page.getByText("GV-2026-0001")).toBeVisible();
    await expect(page.locator(".bill-print")).toContainText("283.50");

    // Print button enabled when clean, disabled when unsaved changes exist
    const printBtn = page.getByRole("button", { name: "Print / Save as PDF" });
    await expect(printBtn).toBeEnabled();
    await page.getByRole("button", { name: "18%" }).click();
    await expect(printBtn).toBeDisabled();

    // Restore 5%, mark Paid via UPI, save -> locks invoice
    await page.getByRole("button", { name: "5%" }).click();
    await page.locator('input[name="paymentStatus"][value="paid"]').check({ force: true });
    await page.locator('input[name="paymentMethod"][value="upi"]').check({ force: true });
    await page.getByRole("button", { name: "Save changes" }).click();

    await expect(page.locator(".bill-print")).toContainText("Paid (UPI)");
    await expect(page.getByRole("button", { name: "Save changes" })).toHaveCount(0);
    await expect(printBtn).toBeEnabled();

    // Back to /admin/orders: billed orders should show View Bill, no Delete, disabled StatusPicker
    await page.getByRole("link", { name: "← Back to Orders" }).click();
    await expect(page).toHaveURL(/\/admin\/orders$/);
    const firstCard = page.locator(".order-card").first();
    await expect(firstCard.getByRole("link", { name: "View Bill" })).toBeVisible();
    await expect(firstCard.getByRole("button", { name: "Delete" })).toHaveCount(0);
    await expect(firstCard.locator(".status-btn")).toBeDisabled();
  });
});
