import { expect, test } from "@playwright/test";

// From the `sm` breakpoint up, featured projects sit thumbnail-left, text-right. The
// thumbnails are all 2:1 cards, so they should line up as one column of equal size no
// matter how long each project's description or tag list is.
for (const width of [700, 1024, 1440]) {
	test(`featured thumbnails render at one size at ${width}px`, async ({ page }) => {
		await page.setViewportSize({ width, height: 900 });
		await page.goto("/", { waitUntil: "load" });

		const widths = await page
			.locator("main img")
			.evaluateAll((images) =>
				images.map((image) => Math.round(image.getBoundingClientRect().width)),
			);

		expect(widths.length).toBeGreaterThan(1);
		expect(new Set(widths).size, `thumbnail widths: ${widths.join(", ")}`).toBe(1);
	});
}
