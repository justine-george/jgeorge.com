import { expect, test } from "@playwright/test";

// Restricted networks (airport Wi-Fi, some ISPs) can block third-party image hosts such as
// GitHub's opengraph.githubassets.com while the site itself loads. Every image on these
// pages must survive that, which in practice means being served from the site itself.
for (const path of ["/", "/projects/"] as const) {
	test(`${path} loads every image when third-party hosts are unreachable`, async ({
		page,
		baseURL,
	}) => {
		const siteOrigin = new URL(baseURL!).origin;
		await page.route(
			(url) => url.origin !== siteOrigin,
			(route) => route.abort("connectionreset"),
		);

		await page.goto(path, { waitUntil: "load" });
		// Below-the-fold thumbnails load lazily; bring each into view the way a reader would.
		for (const image of await page.locator("main img").all()) {
			await image.scrollIntoViewIfNeeded();
			// Settles on load or on error, so a broken image is reported below rather than hanging here.
			await image.evaluate(
				(element: HTMLImageElement) =>
					new Promise<void>((settle) => {
						if (element.complete) return settle();
						element.addEventListener("load", () => settle(), { once: true });
						element.addEventListener("error", () => settle(), { once: true });
					}),
			);
		}

		const images = await page.locator("main img").evaluateAll((elements) =>
			(elements as HTMLImageElement[]).map((image) => ({
				src: image.currentSrc || image.src,
				loaded: image.complete && image.naturalWidth > 0,
			})),
		);

		expect(images.length).toBeGreaterThan(0);
		expect(images.filter((image) => !image.loaded).map((image) => image.src)).toEqual([]);
	});
}
