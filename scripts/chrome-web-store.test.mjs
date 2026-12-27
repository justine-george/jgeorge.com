import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { readUserCount } from "./chrome-web-store.mjs";

const listing = (name) => readFile(new URL(`./fixtures/${name}`, import.meta.url), "utf-8");

test("reads the abbreviated, span-split count from the current listing markup", async () => {
	assert.equal(readUserCount(await listing("chrome-web-store-listing-2026-12.html")), 4000);
});

test("still reads the older spelled-out format", () => {
	assert.equal(readUserCount("<div>4,000 users</div>"), 4000);
});

test("reads a count with a trailing plus", () => {
	assert.equal(readUserCount("<span>10,000+</span><span>users</span>"), 10000);
});

test("expands fractional K and M abbreviations", () => {
	assert.equal(readUserCount("<span>1.5K</span> <span>users</span>"), 1500);
	assert.equal(readUserCount("<span>1.2M</span><span>users</span>"), 1200000);
});

test("ignores counts inside styles and scripts, which a reader never sees", () => {
	const hidden = '<style>.a::after{content:"9 users"}</style><script>var t = "7 users";</script>';
	assert.equal(readUserCount(`${hidden}<span>4K</span><span>users</span>`), 4000);
});

test("refuses to guess when the page shows more than one different count", () => {
	assert.throws(
		() => readUserCount("<span>4K</span><span>users</span> <p>Similar: 2M users</p>"),
		/more than one user count/,
	);
});
