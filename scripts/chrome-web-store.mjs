// Reads the user count out of a Chrome Web Store listing page's HTML.
// Kept separate from update-extension-metrics.mjs so it can be tested without network.
//
// Matches the visible text, not the markup: class names are build-generated and rotate
// between Google deploys, and the count has been split across elements before
// (`<span>4K</span><span>users</span>`). Formats seen so far: "4,000 users",
// "10,000+ users", "4K users".

const ABBREVIATION_MULTIPLIER = { "": 1, K: 1_000, M: 1_000_000, B: 1_000_000_000 };
const USER_COUNT_PATTERN = /\b(\d[\d,]*(?:\.\d+)?)\s*([KMB]?)\+?\s*users\b/gi;

/** Page text as a reader sees it: no scripts, styles or tags. */
function visibleText(html) {
	return html
		.replace(/<(script|style)\b[\s\S]*?<\/\1>/gi, " ")
		.replace(/<[^>]+>/g, " ")
		.replace(/&nbsp;/g, " ");
}

/**
 * @param {string} html  the listing page HTML
 * @returns {number}     the user count the listing shows; abbreviations are expanded,
 *                       so "4K" is 4000 — only as precise as the store displays it
 * @throws {Error}       when no count is found, or when the page shows more than one
 *                       different count and picking one would be a guess
 */
export function readUserCount(html) {
	const counts = new Set();

	for (const [, digits, abbreviation] of visibleText(html).matchAll(USER_COUNT_PATTERN)) {
		const multiplier = ABBREVIATION_MULTIPLIER[abbreviation.toUpperCase()];
		counts.add(Math.round(Number(digits.replaceAll(",", "")) * multiplier));
	}

	if (counts.size === 0) {
		throw new Error("no user count found — the listing markup may have changed");
	}

	if (counts.size > 1) {
		throw new Error(
			`more than one user count on the page (${[...counts].join(", ")}) — refusing to guess`,
		);
	}

	return [...counts][0];
}
