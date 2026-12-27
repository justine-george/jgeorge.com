import { expect, test } from "@playwright/test";

// Tab Keeper is the project with real users, so it leads both the home page's featured list and
// the full project list.
for (const path of ["/", "/projects/"] as const) {
	test(`${path} lists Tab Keeper first`, async ({ page }) => {
		await page.goto(path);

		await expect(page.locator("main article").first().locator("h2, h3")).toContainText(/^\s*Tab Keeper\b/);
	});
}
