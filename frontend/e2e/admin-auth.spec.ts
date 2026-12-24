import { expect, test } from "@playwright/test";
import { installMockBackend, seedAdminSession } from "./helpers/mockBackend";

test.describe("Admin authentication & guards", () => {
  test("first-time setup redirects from /, validates inputs, and creates primary admin", async ({
    page,
  }) => {
    await installMockBackend(page, { setupRequired: true });

    await page.goto("/");
    await expect(page).toHaveURL(/\/admin\/setup$/);

    // Invalid username
    await page.getByLabel("Admin Username").fill("ab");
    await page.getByRole("button", { name: "Create Admin Account" }).click();
    await expect(page.locator(".alert")).toContainText("at least 3 characters");

    // Password mismatch
    await page.getByLabel("Admin Username").fill("owner");
    await page.getByLabel("Password", { exact: true }).fill("StrongPass123!");
    await page.getByLabel("Confirm Password").fill("Different123!");
    await page.getByRole("button", { name: "Create Admin Account" }).click();
    await expect(page.locator(".alert")).toContainText("Passwords do not match");

    // Success
    await page.getByLabel("Confirm Password").fill("StrongPass123!");
    await page.getByRole("button", { name: "Create Admin Account" }).click();
    await expect(page).toHaveURL(/\/admin\/orders$/);
    await expect(page.getByRole("heading", { name: "Orders", exact: true })).toBeVisible();
  });

  test("login handles password visibility toggle, wrong password, success, and logout", async ({
    page,
  }) => {
    await installMockBackend(page, { setupRequired: false });

    await page.goto("/");
    await expect(page).toHaveURL(/\/admin\/login$/);

    const passwordInput = page.getByLabel("Password", { exact: true });
    await expect(passwordInput).toHaveAttribute("type", "password");
    await page.getByRole("button", { name: "Show password" }).click();
    await expect(passwordInput).toHaveAttribute("type", "text");

    // Invalid credentials
    await page.getByLabel("Username").fill("admin");
    await passwordInput.fill("wrongpassword");
    await page.getByRole("button", { name: "Sign In" }).click();
    await expect(page.locator(".alert")).toContainText("Invalid username or password.");

    // Valid credentials
    await passwordInput.fill("password123");
    await page.getByRole("button", { name: "Sign In" }).click();
    await expect(page).toHaveURL(/\/admin\/orders$/);

    // Logout
    await page.getByRole("button", { name: "Logout" }).first().click();
    await expect(page).toHaveURL(/\/admin\/login$/);

    // Protected route redirects back to login
    await page.goto("/admin/menu");
    await expect(page).toHaveURL(/\/admin\/login$/);
  });

  test("redirects authenticated admin from / directly to /admin/orders", async ({ page }) => {
    const state = await installMockBackend(page);
    await seedAdminSession(page, state);
    await page.goto("/");
    await expect(page).toHaveURL(/\/admin\/orders$/);
  });
});
