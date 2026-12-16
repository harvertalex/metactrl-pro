#!/usr/bin/env bun
/**
 * test-bm-link.ts — Ops → BM Link against a fake business.facebook.com (no real requests leave).
 *   bun code/metactrl-pro/_visual-test/test-bm-link.ts
 */
import puppeteer from "puppeteer-core";
import { readFileSync } from "fs";
import { resolve } from "path";

const code = readFileSync(resolve(import.meta.dir, "..", "bookmarklet.js"), "utf8");
const CHROME = "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const posts: { url: string; body: string }[] = [];
const errors: string[] = [];
let fails = 0;
const check = (ok: boolean, what: string) => { console.log((ok ? "✓ " : "✗ ") + what); if (!ok) fails++; };

const browser = await puppeteer.launch({ headless: true, executablePath: CHROME, args: ["--no-sandbox"] });
const page = await browser.newPage();
await page.setViewport({ width: 1440, height: 1000 });
page.on("pageerror", (e) => errors.push(e.message));
page.on("dialog", (d) => d.accept());
await page.setRequestInterception(true);
page.on("request", (req) => {
  const url = req.url();
  if (url.includes("/business/objects/add/connections/")) {
    posts.push({ url, body: req.postData() || "" });
    const bad = url.includes("to_id=222222222");
    req.respond({ contentType: "application/x-javascript", body: "for (;;);" + JSON.stringify(bad ? { error: 100, errorSummary: "No permission" } : { payload: null }) });
  } else if (url.startsWith("https://business.facebook.com/settings")) {
    req.respond({ contentType: "text/html", body: `<!doctype html><meta charset="utf-8"><body><script>
      window.require = (m) => ({ DTSGInitialData: { token: "AB" }, CurrentUserInitialData: { USER_ID: "100" }, LSD: { token: "L" } })[m] || {};
    </script>` });
  } else req.respond({ body: "{}", contentType: "application/json" });
});

await page.goto("https://business.facebook.com/settings?business_id=999", { waitUntil: "domcontentloaded" });
await page.addScriptTag({ content: code });
await sleep(500);
await page.click('[data-opstab="bm-link"]');
check((await page.$eval("#link-bm", (e) => (e as HTMLInputElement).value)) === "999", "BM ID taken from URL");
await page.type("#link-ids", "act_111111111\n222222222, 111111111\njunk");
check((await page.$eval("#link-count", (e) => e.textContent)) === "2 ID", "act_ stripped, duplicates and junk dropped");
await page.click('[data-opsact="link-run"]');
await sleep(3500);
check(posts.length === 2, `2 POSTs (${posts.length})`);
check(posts[0]?.url.endsWith("?business_id=999&from_id=999&from_asset_type=brand&to_id=111111111&to_asset_type=ad-account"), "URL matches the original script");
const body = new URLSearchParams(posts[0]?.body);
check(body.get("fb_dtsg") === "AB" && body.get("__user") === "100" && body.get("jazoest") === "2131", "session params");
const text = await page.$eval("#ar-modal", (e) => e.textContent || "");
check(text.includes("1 accepted, 1 failed") && text.includes("No permission"), "FB error surfaces in the log");
await (await page.$("#ar-modal"))!.screenshot({ path: resolve(import.meta.dir, "bm-link.png") });
check(!errors.length, "no JS errors " + errors.join(" | "));
await browser.close();
process.exit(fails ? 1 : 0);
