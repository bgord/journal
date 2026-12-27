import { expect, test } from "@playwright/test";

test.beforeEach(async ({ context }) => {
  const response = await context.request.post("/api/auth/sign-in/email", {
    data: { email: "admin@example.com", password: "1234567890" },
  });

  await expect(response).toBeOK();
});

test("Entry history - open and close", async ({ page }) => {
  await page.goto("/");

  await page.getByRole("link", { name: "History" }).first().click();

  await expect(page).toHaveURL(/\/entry\/[^/]+\/history/);
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  await expect(page.getByPlaceholder("Search...")).toBeVisible();

  await dialog.getByRole("button").click();

  await expect(page).toHaveURL((url) => url.pathname === "/");
  await expect(dialog).toBeHidden();
});

test("Entry history - direct visit", async ({ page }) => {
  await page.goto("/");
  const href = await page.getByRole("link", { name: "History" }).first().getAttribute("href");

  const response = await page.goto(String(href));

  expect(response?.status()).toEqual(200);
  await expect(page.getByRole("dialog")).toBeVisible();
});
