import { expect, test } from "@playwright/test";
import { installMockBackend, seedAdminSession } from "./helpers/mockBackend";

test.describe("Admin Order History, Exports, and Table QR Downloads", () => {
  test("filters, sorts, resets Order History and downloads real Excel & PDF reports", async ({
    page,
  }) => {
    const state = await installMockBackend(page);
    await seedAdminSession(page, state);

    await page.goto("/admin/history");
    await expect(page.getByRole("heading", { name: "Order History" })).toBeVisible();
    await expect(page.getByText("Masala Dosa")).toBeVisible();
    await expect(page.getByText("Pani Puri")).toBeVisible();

    // KPIs: 200 + 70 = 270 across 2 completed orders
    await expect(page.locator(".kpi-mini").first()).toContainText("270");

    // Search filter
    await page.getByLabel("Search item or order").fill("Pani");
    await expect(page.locator("table.data-table tbody tr")).toHaveCount(1);
    await expect(page.getByText("Pani Puri")).toBeVisible();

    // Open advanced filters & reset
    await page.getByRole("button", { name: /Toggle date and price filters/i }).click();
    await page.getByRole("button", { name: "Reset Filters" }).click();
    await expect(page.locator("table.data-table tbody tr")).toHaveCount(2);

    // Sort by price desc
    await page.getByLabel("Sort by").selectOption("price_desc");
    await expect(page.locator("table.data-table tbody tr").first()).toContainText("Masala Dosa");

    // Export Excel download
    const excelPromise = page.waitForEvent("download");
    await page.getByRole("button", { name: "Export Excel" }).click();
    const excelDownload = await excelPromise;
    expect(excelDownload.suggestedFilename()).toMatch(/^order-history-\d{4}-\d{2}-\d{2}\.xlsx$/);
    const excelPath = await excelDownload.path();
    expect(excelPath).toBeTruthy();

    // Export PDF download
    const pdfPromise = page.waitForEvent("download");
    await page.getByRole("button", { name: "Export PDF" }).click();
    const pdfDownload = await pdfPromise;
    expect(pdfDownload.suggestedFilename()).toMatch(/^order-history-\d{4}-\d{2}-\d{2}\.pdf$/);
    const pdfPath = await pdfDownload.path();
    expect(pdfPath).toBeTruthy();
  });

  test("validates Table QR input, generates QR cards, and downloads QR PNG", async ({
    page,
  }) => {
    const state = await installMockBackend(page);
    await seedAdminSession(page, state);

    await page.goto("/admin/qr");
    await expect(page.getByRole("heading", { name: "Table QR Codes", exact: true })).toBeVisible();

    const input = page.getByLabel("Number of Tables");
    await input.fill("501");
    await page.getByRole("button", { name: "Generate QR Codes" }).click();
    await expect(page.locator(".alert")).toContainText("maximum of 500");

    await input.fill("3");
    await page.getByRole("button", { name: "Generate QR Codes" }).click();
    await expect(page.locator(".qr-card")).toHaveCount(3);
    await expect(page.getByRole("button", { name: "Generate QR Codes" })).toHaveClass(/btn-sm/);
    await expect(page.getByRole("button", { name: "🖨️ Print All" })).toHaveClass(/btn-sm/);
    await expect(page.locator(".qr-card").first().getByRole("button", { name: /Download/i })).toHaveClass(/btn-xs/);
    await expect(page.getByText("/menu?table=1")).toBeVisible();
    await expect(page.getByText("/menu?table=3")).toBeVisible();

    // Download QR PNG for Table 1
    const downloadPromise = page.waitForEvent("download");
    await page.locator(".qr-card").first().getByRole("button", { name: /Download/i }).click();
    const qrDownload = await downloadPromise;
    expect(qrDownload.suggestedFilename()).toBe("g-veg-table-1.png");
    const qrPath = await qrDownload.path();
    expect(qrPath).toBeTruthy();
  });
});
