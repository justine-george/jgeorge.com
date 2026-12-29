import { expect, test, type Page } from "@playwright/test";

// Each test pins one Laws-of-UX rule to the pages it applies to.

const READING_COLUMN_PX = 728; // 45.5rem: today's text width, kept for every reading page

// Fitts's law: every control on a phone is at least 44x44 CSS px. A card whose title link is
// stretched over the whole card (::after, absolutely positioned) counts as the card's size.
async function smallTargets(page: Page, selector: string) {
	return page.locator(selector).evaluateAll((elements) =>
		elements.flatMap((element) => {
			const style = getComputedStyle(element);
			let box = element.getBoundingClientRect();
			if (style.visibility === "hidden" || box.width === 0 || box.height === 0) return [];

			const after = getComputedStyle(element, "::after");
			if (after.content !== "none" && after.position === "absolute") {
				let holder = element.parentElement;
				while (holder && getComputedStyle(holder).position === "static") holder = holder.parentElement;
				if (holder) box = holder.getBoundingClientRect();
			}
			const label = (element.getAttribute("aria-label") ?? element.textContent ?? "").trim();
			return box.width < 44 || box.height < 44
				? [`${label.slice(0, 40)} (${Math.round(box.width)}x${Math.round(box.height)})`]
				: [];
		}),
	);
}

for (const path of ["/", "/projects/"] as const) {
	test(`Fitts: ${path} has no tap target under 44px on a phone`, async ({ page }) => {
		await page.setViewportSize({ width: 393, height: 852 });
		await page.goto(path);

		expect(await smallTargets(page, "main a, main button, footer a")).toEqual([]);
	});
}

// One card, one target: a click anywhere on a project card (image, title, description,
// technologies) lands on the card's link. Checked by asking the browser what is under the pointer.
for (const path of ["/", "/projects/"] as const) {
	for (const width of [393, 1440]) {
		test(`${path} project cards are clickable everywhere at ${width}px`, async ({ page }) => {
			await page.setViewportSize({ width, height: 900 });
			await page.goto(path);
			// Overlays that aren't part of the card: Astro's dev toolbar (dev server only) and the
			// cookie banner (gone once answered).
			await page.addStyleTag({ content: "astro-dev-toolbar, #cookie-banner { display: none !important; }" });

			const misses = await page.locator("main article").evaluateAll((cards) =>
				cards.flatMap((card) => {
					const href = card.querySelector<HTMLAnchorElement>(":is(h2, h3) a")!.href;
					return [...card.querySelectorAll<HTMLElement>("img, :is(h2, h3), p")].flatMap((part) => {
						// "instant": the site scrolls smoothly, which would leave the box below stale.
						part.scrollIntoView({ block: "center", behavior: "instant" });
						const box = part.getBoundingClientRect();
						const hit = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2);
						const link = hit?.closest("a");
						return link?.href === href ? [] : [`${href.split("/").pop()} ${part.tagName.toLowerCase()} → ${hit?.tagName.toLowerCase()}`];
					});
				}),
			);
			expect(misses).toEqual([]);

			// A card's own second link (Tab Keeper's user count → its store page) stays on top of the
			// card-wide link, so it still opens the store page.
			const buried = await page.locator("main article").evaluateAll((cards) =>
				cards.flatMap((card) => {
					const title = card.querySelector<HTMLAnchorElement>(":is(h2, h3) a")!;
					return [...card.querySelectorAll<HTMLAnchorElement>("a")]
						.filter((link) => link !== title)
						.flatMap((link) => {
							link.scrollIntoView({ block: "center", behavior: "instant" });
							const box = link.getBoundingClientRect();
							const hit = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2);
							return hit?.closest("a") === link ? [] : [link.href];
						});
				}),
			);
			expect(buried).toEqual([]);
			expect(misses).toEqual([]);
		});
	}
}

// Jakob's law: the navigation sits in the same place on every page, and page content starts
// on the same left edge as the header, so moving between pages never shifts what you scan.
test("Jakob: header and content keep one left edge across pages", async ({ page }) => {
	await page.setViewportSize({ width: 1440, height: 900 });
	const edges: Record<string, { header: number; main: number }> = {};
	for (const path of ["/", "/projects/", "/experience/", "/posts/", "/about/"]) {
		await page.goto(path);
		edges[path] = await page.evaluate(() => ({
			header: Math.round(document.querySelector("#main-header")!.getBoundingClientRect().left),
			main: Math.round(document.querySelector("main")!.getBoundingClientRect().left),
		}));
	}

	const homeHeader = edges["/"]!.header;
	for (const [path, edge] of Object.entries(edges)) {
		expect(edge.header, `${path} header left edge`).toBe(homeHeader);
		expect(edge.main, `${path} content left edge`).toBe(homeHeader);
	}
});

// Reading pages keep a comfortable line length even though the frame is wide: no paragraph runs
// wider than the reading column.
for (const path of ["/experience/", "/posts/", "/about/", "/posts/how-anonymous-login-works-on-tabkeeper/"] as const) {
	test(`${path} keeps paragraphs to the reading column on a wide screen`, async ({ page }) => {
		await page.setViewportSize({ width: 1440, height: 900 });
		await page.goto(path);

		const widths = await page
			.locator("main p, main q")
			.evaluateAll((blocks) => blocks.map((block) => Math.round(block.getBoundingClientRect().width)));
		expect(widths.length).toBeGreaterThan(0);
		expect(Math.max(...widths)).toBeLessThanOrEqual(READING_COLUMN_PX);
	});
}

// Reading pages fill the wide frame the same way: the main text on the left, supporting
// information ending at the header's right edge.
const supportingColumns = [
	{ path: "/about/", what: "technical skills", selector: "main #technical-skills" },
	{ path: "/posts/", what: "the first post's date", selector: "main li time" },
	{ path: "/experience/", what: "the first job's dates", selector: "main li .job-dates" },
] as const;

for (const { path, what, selector } of supportingColumns) {
	test(`${path} puts ${what} at the frame's right edge`, async ({ page }) => {
		await page.setViewportSize({ width: 1440, height: 900 });
		await page.goto(path);

		const headerRight = await page
			.locator("#main-header")
			.evaluate((header) => Math.round(header.getBoundingClientRect().right));
		const right = await page
			.locator(selector)
			.first()
			.evaluate((element) => Math.round(element.getBoundingClientRect().right));
		expect(Math.abs(right - headerRight), `${what} ends ${headerRight - right}px short`).toBeLessThanOrEqual(1);
	});

	test(`${path} stacks without sideways scrolling on a phone`, async ({ page }) => {
		await page.setViewportSize({ width: 393, height: 852 });
		await page.goto(path);

		const overflow = await page.evaluate(
			() => document.documentElement.scrollWidth - document.documentElement.clientWidth,
		);
		expect(overflow).toBe(0);
	});
}

// A blog post balances the wide frame: the article keeps the reading column on the left and the
// table of contents fills the right side, ending where the header ends.
test("blog post spans the frame: article on the left, contents on the right", async ({ page }) => {
	await page.setViewportSize({ width: 1440, height: 900 });
	await page.goto("/posts/how-anonymous-login-works-on-tabkeeper/");

	const layout = await page.evaluate(() => ({
		headerRight: Math.round(document.querySelector("#main-header")!.getBoundingClientRect().right),
		articleWidth: document.querySelector("main article")!.getBoundingClientRect().width,
		contentsRight: Math.round(document.querySelector("main aside")!.getBoundingClientRect().right),
	}));

	expect(layout.articleWidth).toBeLessThanOrEqual(READING_COLUMN_PX);
	expect(Math.abs(layout.contentsRight - layout.headerRight), "contents end at the frame's right edge").toBeLessThanOrEqual(1);
});

// The wide homepage puts the proof of work beside the introduction: on a laptop screen the
// first featured project is visible without scrolling.
test("homepage shows the first featured project above the fold on a laptop", async ({ page }) => {
	await page.setViewportSize({ width: 1440, height: 900 });
	await page.goto("/");

	const top = await page.locator("main article").first().evaluate((card) => card.getBoundingClientRect().top);
	expect(top).toBeLessThan(900);
});

// Doherty threshold: the introduction is in the page itself, not drawn by JavaScript behind a
// loading skeleton, so it shows at once and is there for search engines and no-JS readers.
test.describe("without JavaScript", () => {
	test.use({ javaScriptEnabled: false });

	test("the homepage introduction is in the HTML", async ({ page }) => {
		await page.goto("/");

		await expect(page.locator("main h1")).toHaveText("Justine George");
		await expect(page.locator("main .animate-pulse")).toHaveCount(0);
	});
});

// The Projects page is where the details live, so every description shows in full there. The
// homepage cards are a teaser and keep a three-line cut, so the featured row stays even.
async function cutDescriptions(page: Page) {
	return page
		.locator("main article p.project-description")
		.evaluateAll((descriptions) =>
			descriptions
				.filter((description) => description.scrollHeight > description.clientHeight + 1)
				.map((description) => description.textContent!.slice(0, 40)),
		);
}

for (const width of [393, 1440]) {
	test(`/projects/ shows every project description in full at ${width}px`, async ({ page }) => {
		await page.setViewportSize({ width, height: 900 });
		await page.goto("/projects/");

		await expect(page.locator("main article p.project-description").first()).toBeVisible();
		expect(await cutDescriptions(page)).toEqual([]);
	});
}

test("homepage cards cut long descriptions at three lines", async ({ page }) => {
	await page.setViewportSize({ width: 1440, height: 900 });
	await page.goto("/");

	// Nexus's description runs past three lines at this width; the cut is what keeps the row even.
	expect((await cutDescriptions(page)).length).toBeGreaterThan(0);
	const lineClamps = await page
		.locator("main article p.project-description")
		.evaluateAll((descriptions) => descriptions.map((description) => getComputedStyle(description).webkitLineClamp));
	expect(new Set(lineClamps)).toEqual(new Set(["3"]));
});

// Images declare their size so the layout doesn't jump while they load.
for (const path of ["/", "/projects/"] as const) {
	test(`${path} reserves space for every image before it loads`, async ({ page }) => {
		await page.goto(path);

		const missing = await page
			.locator("main img")
			.evaluateAll((images) =>
				images.filter((image) => !image.getAttribute("width") || !image.getAttribute("height")).map((image) => image.getAttribute("src")),
			);
		expect(missing).toEqual([]);
	});
}
