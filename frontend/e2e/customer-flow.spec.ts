import { expect, test } from "@playwright/test";
import { installMockBackend } from "./helpers/mockBackend";

test.describe("Customer ordering flow", () => {
  test("browses menu via QR URL, filters, searches, edits cart, places order, and tracks status", async ({
    page,
  }) => {
    const state = await installMockBackend(page);

    await page.goto("/menu?table=4");
    await expect(page.getByText("Table 4")).toBeVisible();
    await expect(page.getByText("Masala Dosa")).toBeVisible();
    await expect(page.getByText("Paneer Tikka")).toBeVisible();
    // Hidden menu item must not appear on customer menu
    await expect(page.getByText("Hidden Special")).toHaveCount(0);

    // Category filter (legacy "Paneer" item maps under "Starters" with Paneer tag)
    await page.getByRole("button", { name: "Starters" }).click();
    await expect(page.getByText("Paneer Tikka")).toBeVisible();
    await expect(page.getByText("Masala Dosa")).toHaveCount(0);

    // Search + empty state + reset
    const searchInput = page.getByLabel("Search menu");
    await searchInput.fill("does-not-exist");
    await expect(page.getByRole("heading", { name: "No food found" })).toBeVisible();
    await page.getByRole("button", { name: "View All Food" }).click();
    await expect(page.getByText("Masala Dosa")).toBeVisible();

    // Search clear button
    await searchInput.fill("Pani");
    await expect(page.getByText("Pani Puri")).toBeVisible();
    await expect(page.getByText("Masala Dosa")).toHaveCount(0);
    await page.getByRole("button", { name: "Clear search" }).click();
    await expect(page.getByText("Masala Dosa")).toBeVisible();

    // Add to cart + stepper + floating cart
    const dosaCard = page.locator("article.food-card", { hasText: "Masala Dosa" });
    await dosaCard.getByRole("button", { name: "+ Add" }).click();
    await dosaCard.getByRole("button", { name: "Increase Masala Dosa" }).click();
    const paneerCard = page.locator("article.food-card", { hasText: "Paneer Tikka" });
    await paneerCard.getByRole("button", { name: "+ Add" }).click();

    await expect(page.locator(".floating-cart")).toContainText("3 items");
    await page.locator(".floating-cart").click();

    // Checkout page
    await expect(page).toHaveURL(/\/order$/);
    await expect(page.getByLabel("Table Number")).toHaveValue("4");

    // Validation: invalid table number
    await page.getByLabel("Table Number").fill("99");
    await page.getByRole("button", { name: /Place Order/i }).click();
    await expect(page.locator(".alert")).toContainText("Table number must be between 1 and 10.");

    // Valid table number, remove Paneer Tikka, place order
    await page.getByLabel("Table Number").fill("4");
    await page.getByRole("button", { name: "Remove Paneer Tikka" }).click();
    await expect(page.getByText("Paneer Tikka")).toHaveCount(0);
    await page.getByRole("button", { name: /Place Order/i }).click();

    // Tracking page
    await expect(page).toHaveURL(/\/order-status$/);
    await expect(page.locator(".status-card-title")).toContainText("New");
    await expect(page.locator(".status-table-pill")).toHaveText("Table 4");
    await expect(page.getByRole("list", { name: "Order progress" })).toBeVisible();

    // Simulate kitchen marking order completed and reload
    state.orders[0].status = "completed";
    await page.reload();
    await expect(page.locator(".status-card-title")).toContainText("Completed");
  });

  test("handles empty cart and missing tracking token gracefully", async ({ page }) => {
    await installMockBackend(page);

    await page.goto("/order");
    await expect(page.getByText("Your cart is empty")).toBeVisible();
    await page.getByRole("link", { name: "Browse Menu" }).click();
    await expect(page).toHaveURL(/\/menu$/);

    await page.goto("/order-status");
    await expect(page.getByText(/no saved order to track/i)).toBeVisible();
  });

  test("shows styled 404 page for unknown routes", async ({ page }) => {
    await installMockBackend(page);
    await page.goto("/this-page-does-not-exist");
    await expect(page.getByText("Page not found")).toBeVisible();
  });
});
