#!/usr/bin/env bun
/**
 * test-add-card.ts — Ops → Add Card against a fake FB (no real requests leave). Test card only.
 *   bun code/metactrl-pro/_visual-test/test-add-card.ts
 */
import puppeteer from "puppeteer-core";
import { readFileSync } from "fs";
import { resolve } from "path";

const code = readFileSync(resolve(import.meta.dir, "..", "bookmarklet.js"), "utf8");
const CHROME = "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const posts: { url: string; body: string }[] = [];
const errors: string[] = [];
const logs: string[] = [];
let fails = 0;
const check = (ok: boolean, what: string) => { console.log((ok ? "✓ " : "✗ ") + what); if (!ok) fails++; };

const browser = await puppeteer.launch({ headless: true, executablePath: CHROME, args: ["--no-sandbox"] });
const page = await browser.newPage();
await page.setViewport({ width: 1440, height: 1000 });
page.on("pageerror", (e) => errors.push(e.message));
page.on("console", (m) => logs.push(m.text()));
page.on("dialog", (d) => d.accept());
await page.setRequestInterception(true);
page.on("request", (req) => {
  const url = req.url();
  const cors = { "Access-Control-Allow-Origin": "https://business.facebook.com", "Access-Control-Allow-Credentials": "true", "Access-Control-Allow-Headers": "content-type,x-fb-friendly-name" };
  if (url.includes("/ajax/payment/token_proxy.php")) {
    if (req.method() === "OPTIONS") return void req.respond({ status: 204, headers: cors });
    posts.push({ url, body: req.postData() || "" });
    const reply = posts.length === 1 ? { errors: [{ message: "Card declined" }] } : { data: { add_credit_card: { ok: true } } };
    req.respond({ headers: cors, contentType: "application/json", body: JSON.stringify(reply) });
  } else if (url.startsWith("https://business.facebook.com/settings")) {
    req.respond({ contentType: "text/html", body: `<!doctype html><meta charset="utf-8"><body><script>
      window.require = (m) => ({ DTSGInitialData: { token: "AB" }, CurrentUserInitialData: { USER_ID: "100" }, LSD: { token: "L" },
        BusinessUnifiedNavigationContext: { adAccountID: "555555555" } })[m] || {};
    </script>` });
  } else req.respond({ body: "{}", contentType: "application/json" });
});

await page.goto("https://business.facebook.com/settings?business_id=999", { waitUntil: "domcontentloaded" });
await page.addScriptTag({ content: code });
await sleep(500);
await page.click('[data-opstab="add-card"]');
const val = (k: string) => page.$eval(`[data-card="${k}"]`, (e) => (e as HTMLInputElement).value);
check((await val("cardAcc")) === "555555555", "ad account prefilled");

await page.click('[data-opsact="card-run"]');
await sleep(300);
check(posts.length === 0, "empty form sends nothing");

for (const [k, v] of [["cardName", "Test Holder"], ["cardNumber", "4111 1111 1111 1111"], ["cardMonth", "1"], ["cardYear", "30"], ["cardCvc", "987"], ["cardCountry", "us"]])
  await page.type(`[data-card="${k}"]`, v);

await page.click('[data-opsact="card-run"]');
await sleep(800);
let text = await page.$eval("#ar-modal", (e) => e.textContent || "");
check(posts.length === 1 && text.includes("Card declined"), "FB decline shown");
check((await val("cardNumber")) !== "", "form kept after decline");

await page.click('[data-opsact="card-run"]');
await sleep(800);
check(posts.length === 2 && posts[1].url.startsWith("https://business.secure.facebook.com/"), "business host");
const body = new URLSearchParams(posts[1]?.body);
const input = JSON.parse(body.get("variables") || "{}").input || {};
check(body.get("doc_id") === "4126726757375265" && body.get("av") === "100" && body.get("fb_dtsg") === "AB", "session params + doc_id");
check(input.credit_card_number?.sensitive_string_value === "4111111111111111" && input.credit_card_first_6?.sensitive_string_value === "411111" && input.credit_card_last_4?.sensitive_string_value === "1111", "card split");
check(input.expiry_month === "01" && input.expiry_year === "2030" && input.billing_address?.country_code === "US" && input.payment_account_id === "555555555", "expiry, country, account");
check((await val("cardNumber")) === "" && (await val("cardCvc")) === "", "number and CVV cleared");

text = await page.$eval("#ar-modal", (e) => e.textContent || "");
const storage = await page.evaluate(() => JSON.stringify(localStorage));
const leaked = [text, storage, logs.join(" ")].some((s) => s.includes("4111111111111111") || s.includes("987"));
check(!leaked, "no card number / CVV in panel, storage or console");
await (await page.$("#ar-modal"))!.screenshot({ path: resolve(import.meta.dir, "add-card.png") });
check(!errors.length, "no JS errors " + errors.join(" | "));
await browser.close();
process.exit(fails ? 1 : 0);
