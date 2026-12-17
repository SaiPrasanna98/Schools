import { expect, test } from "@playwright/test";

test.describe("BoardCheck family journey", () => {
  test("guest discovers boarding schools and sees apply link on Exeter", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { name: "BoardCheck" })).toBeVisible();
    await expect(page.getByText(/not a college or university finder/i)).toBeVisible();

    await page.getByRole("link", { name: "Browse boarding schools" }).click();
    await expect(page.getByRole("heading", { name: "Discover boarding schools" })).toBeVisible();
    await expect(page.getByText(/\d+ boarding schools/)).toBeVisible({ timeout: 30_000 });

    await page.getByPlaceholder("Search Exeter").fill("Exeter");
    await expect(page.getByRole("link", { name: "Phillips Exeter Academy" })).toBeVisible({ timeout: 30_000 });
    await page.getByRole("link", { name: "Phillips Exeter Academy" }).click();

    await expect(page.getByRole("heading", { name: "Phillips Exeter Academy" })).toBeVisible();
    await expect(page.getByRole("link", { name: /Apply on/i })).toBeVisible();
  });

  test("sign in, run eligibility, open recommended schools", async ({ page }) => {
    await page.goto("/#sign-in");
    await page.getByLabel("Username").fill("family");
    await page.getByLabel("Password").fill("family");
    await page.getByRole("button", { name: "Sign in", exact: true }).click();

    await expect(page).toHaveURL(/\/dashboard/);
    await expect(page.getByRole("heading", { name: /Boarding school command center|Family dashboard/i })).toBeVisible();

    await page.goto("/check");
    await expect(page.getByRole("heading", { name: "Eligibility assessment" })).toBeVisible();
    await page.getByRole("button", { name: "Check schools" }).click();
    await expect(page).toHaveURL(/\/results/, { timeout: 60_000 });
    await expect(page.getByText(/meet|eligibility|results/i).first()).toBeVisible();

    await page.goto("/recommended");
    await expect(page.getByRole("heading", { name: "Recommended schools" })).toBeVisible();
    await page.getByRole("button", { name: /Regenerate recommendations|Ranking/i }).click();
    await expect(page.getByText(/% fit/i).first()).toBeVisible({ timeout: 60_000 });
  });
});
