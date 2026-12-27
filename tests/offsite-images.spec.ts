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
