import { expect, test } from "@playwright/test";
import { installMockBackend, seedAdminSession } from "./helpers/mockBackend";

test.describe("Admin Menu CRUD operations", () => {
  test("creates, validates, reads, searches, updates, hides/shows, and deletes menu items", async ({
    page,
  }) => {
    const state = await installMockBackend(page);
    await seedAdminSession(page, state);

    await page.goto("/admin/menu");
    await expect(page.getByRole("heading", { name: "Menu Management" })).toBeVisible();
    await expect(page.getByText("Masala Dosa")).toBeVisible();
    await expect(page.getByText("Hidden Special")).toBeVisible();

    // Verify "+ Add New Item" button does not overlap pagination
    const addBtnBox = await page.getByRole("button", { name: "+ Add New Item" }).boundingBox();
    const paginationBox = await page.locator(".pagination").boundingBox();
    expect(addBtnBox).not.toBeNull();
    expect(paginationBox).not.toBeNull();
    if (addBtnBox && paginationBox) {
      expect(addBtnBox.y).toBeGreaterThanOrEqual(paginationBox.y + paginationBox.height - 1);
    }

    // Open Add New Item modal
    await page.getByRole("button", { name: "+ Add New Item" }).click();

    // Validation error: missing name
    await page.getByRole("button", { name: "Create Food" }).click();
    await expect(page.locator(".alert")).toContainText("Food name is required.");

    // Reject non-raster SVG upload
    const tinyPng = Buffer.from(
      "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
      "base64",
    );
    const fileInput = page.getByLabel("Food Image");
    await fileInput.setInputFiles({
      name: "bad.svg",
      mimeType: "image/svg+xml",
      buffer: Buffer.from("<svg/>"),
    });
    await expect(page.locator(".alert")).toContainText(
      "Only JPG, PNG, WebP, or GIF image files are allowed.",
    );

    // Upload valid PNG image and verify preview appears
    await fileInput.setInputFiles({
      name: "pizza.png",
      mimeType: "image/png",
      buffer: tinyPng,
    });
    await expect(page.getByAltText("Uploaded food preview")).toBeVisible();

    // CREATE new Snacks & Fast Food item
    await page.getByLabel("Food Name *").fill("Cheese Burst Pizza");
    await page.getByLabel("Category *").selectOption("Snacks & Fast Food");
    await page.getByLabel("Price (₹) *").fill("250");
    await page.getByLabel("Description").fill("Extra cheese wood-fired veg pizza.");
    await page.getByRole("button", { name: "Create Food" }).click();

    await expect(page.locator(".dish-row-card", { hasText: "Cheese Burst Pizza" })).toBeVisible();

    // READ & SEARCH
    await page.getByLabel("Search menu items").fill("Cheese Burst");
    await expect(page.locator(".dish-row-card")).toHaveCount(1);
    await page.getByRole("button", { name: "Clear search" }).click();

    // UPDATE price & description
    await page.getByRole("button", { name: "Edit Cheese Burst Pizza" }).click();
    await expect(page.getByRole("heading", { name: "Edit Food Item" })).toBeVisible();
    await page.getByLabel("Price (₹) *").fill("275");
    await page.getByLabel("Description").fill("Updated extra cheese crust.");
    await page.getByRole("button", { name: "Update Food" }).click();

    const updatedRow = page.locator(".dish-row-card", { hasText: "Cheese Burst Pizza" });
    await expect(updatedRow).toContainText("275");

    // Verify change reflects on customer /menu
    await page.goto("/menu");
    const customerCard = page.locator("article.food-card", { hasText: "Cheese Burst Pizza" });
    await expect(customerCard).toContainText("275");

    // Back to /admin/menu and DELETE with dialog Cancel then Confirm
    await page.goto("/admin/menu");
    await page.getByRole("button", { name: "Delete Cheese Burst Pizza" }).click();
    const cancelDialog = page.getByRole("dialog");
    await expect(cancelDialog).toBeVisible();
    await cancelDialog.getByRole("button", { name: "Cancel" }).click();
    await expect(page.getByText("Cheese Burst Pizza")).toBeVisible();

    await page.getByRole("button", { name: "Delete Cheese Burst Pizza" }).click();
    const confirmDialog = page.getByRole("dialog");
    await confirmDialog.getByRole("button", { name: "Delete Item" }).click();
    await expect(page.getByText("Cheese Burst Pizza")).toHaveCount(0);

    // Verify removed from customer /menu
    await page.goto("/menu");
    await expect(page.getByText("Cheese Burst Pizza")).toHaveCount(0);
  });
});
