import { expect, test } from "@playwright/test";

// From the `sm` breakpoint up, featured projects sit thumbnail-left, text-right. The
// thumbnails should line up as one column of equal size no matter how long each project's
// description or tag list is. Every thumbnail fills the same width, so a card that isn't
// 2:1 like the rest shows up as a different height.
for (const width of [700, 1024, 1440]) {
	test(`featured thumbnails render at one size at ${width}px`, async ({ page }) => {
		await page.setViewportSize({ width, height: 900 });
		await page.goto("/", { waitUntil: "load" });

		const sizes = await page.locator("main img").evaluateAll((images) =>
			images.map((image) => {
				const { width, height } = image.getBoundingClientRect();
				return `${Math.round(width)}x${Math.round(height)}`;
			}),
		);

		expect(sizes.length).toBeGreaterThan(1);
		expect(new Set(sizes).size, `thumbnail sizes: ${sizes.join(", ")}`).toBe(1);
	});
}
