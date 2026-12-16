#!/usr/bin/env bun
/**
 * test-account-picker.ts — account dropdown in Ops → BM Link / Add Card, against a fake FB.
 * Pages: with __accessToken, without it (bootloader fallback), slow loading, without any token.
 *   bun code/metactrl-pro/_visual-test/test-account-picker.ts
 */
import puppeteer, { type Page } from "puppeteer-core";
import { readFileSync } from "fs";
import { resolve } from "path";

const code = readFileSync(resolve(import.meta.dir, "..", "bookmarklet.js"), "utf8");
const CHROME = "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
let fails = 0;
const check = (ok: boolean, what: string) => { console.log((ok ? "✓ " : "✗ ") + what); if (!ok) fails++; };

const ACCS = [
  { id: "act_111111111", account_id: "111111111", name: "CA-gamb-01", currency: "USD", account_status: 1 },
  { id: "act_222222222", account_id: "222222222", name: "AU-gamb-02", currency: "AUD", account_status: 2 },
  { id: "act_333333333", account_id: "333333333", name: 'DE "x" <img src=x onerror=window.__xss=1>', currency: "EUR", account_status: 1 },
];

const browser = await puppeteer.launch({ headless: true, executablePath: CHROME, args: ["--no-sandbox"] });

async function open(mode: "token" | "fallback" | "none", slowMs = 0) {
  const page: Page = await browser.newPage();
  await page.setViewport({ width: 1440, height: 1000 });
  const errors: string[] = [];
  const dialogs: string[] = [];
  const graph: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("dialog", (d) => { dialogs.push(d.message()); d.dismiss(); });
  await page.setRequestInterception(true);
  page.on("request", (req) => {
    const url = req.url();
    const cors = { "Access-Control-Allow-Origin": "https://business.facebook.com", "Access-Control-Allow-Credentials": "true", "Access-Control-Allow-Headers": "content-type" };
    if (/^https:\/\/(adsmanager-)?graph\.facebook\.com\//.test(url)) {
      if (req.method() === "OPTIONS") return void req.respond({ status: 204, headers: cors });
      graph.push(url);
      if (url.includes("/campaigns")) return void req.respond({ headers: cors, contentType: "application/json", body: JSON.stringify({ data: [{ id: "c1", name: "test camp", status: "ACTIVE" }] }) });
      // two pages, to exercise paging
      const second = url.includes("after=2");
      const body = second ? { data: ACCS.slice(2) } : { data: ACCS.slice(0, 2), paging: { next: "https://graph.facebook.com/v25.0/me/adaccounts?after=2" } };
      setTimeout(() => req.respond({ headers: cors, contentType: "application/json", body: JSON.stringify(body) }), slowMs);
    } else if (url.includes("/ajax/bootloader-endpoint/")) {
      req.respond({ contentType: "text/plain", body: mode === "fallback" ? '{"access_token":"EAAIfallback"}' : "{}" });
    } else if (url.startsWith("https://business.facebook.com/settings")) {
      req.respond({ contentType: "text/html", body: `<!doctype html><meta charset="utf-8"><body><script>
        ${mode === "token" ? "window.__accessToken = 'EAAIpage';" : ""}
        window.require = (m) => ({ DTSGInitialData: { token: "AB" }, CurrentUserInitialData: { USER_ID: "100" } })[m] || {};
      </script>` });
    } else req.respond({ body: "{}", contentType: "application/json" });
  });
  await page.goto("https://business.facebook.com/settings?business_id=999", { waitUntil: "domcontentloaded" });
  await page.addScriptTag({ content: code });
  await sleep(700);
  if (mode === "token") await page.click("#tab-ops"); // panel opens on Accounts when there is a token
  return { page, errors, dialogs, graph };
}

const text = (page: Page, sel: string) => page.$eval(sel, (e) => e.textContent?.trim() || "");
const value = (page: Page, sel: string) => page.$eval(sel, (e) => (e as HTMLInputElement).value);
const checked = (page: Page) => page.$$eval("[data-pick]:checked", (els) => els.map((e) => e.getAttribute("data-pick")));
const shown = (page: Page) => page.$$eval("[data-pickrow]", (els) => els.filter((e) => (e as HTMLElement).style.display !== "none").length);

/* ---- page with a token ---- */
{
  const { page, errors, dialogs } = await open("token");
  await page.click('[data-opstab="bm-link"]');
  await page.click('[data-picktoggle="link"]');
  await sleep(300);
  check((await page.$$("[data-pickrow]")).length === 3, "BM Link: all accounts from both pages");

  await page.type("[data-picksearch]", "gamb");
  check((await shown(page)) === 2, "search filters rows");
  check(await page.evaluate(() => document.activeElement?.hasAttribute("data-picksearch") === true), "search keeps focus while typing");
  await page.click('[data-opsact="pick-all"]');
  check((await value(page, "#link-ids")) === "222222222\n111111111", "Select shown takes only the filtered rows (list is sorted by name)");
  check((await text(page, '[data-picktoggle="link"]')).includes("2 selected") && (await text(page, "#link-count")) === "2 ID", "counter and button text");

  await page.click('[data-pick="111111111"]');
  check((await value(page, "#link-ids")) === "222222222", "uncheck removes the ID");
  await page.click("#link-ids", { clickCount: 3 });
  await page.keyboard.press("End");
  await page.type("#link-ids", "\nact_333333333");
  check((await checked(page)).sort().join() === "222222222,333333333", "typed ID ticks its checkbox");
  await (await page.$("#ar-modal"))!.screenshot({ path: resolve(import.meta.dir, "picker-link.png") });

  await page.click('[data-opsact="link-run"]');
  await sleep(300);
  check(/AU-gamb-02 \(222222222\)/.test(dialogs.at(-1) || ""), "confirm names the accounts");

  await page.click('[data-opsact="pick-none"]');
  check((await value(page, "#link-ids")) === "" && (await checked(page)).length === 0, "Clear empties the list");

  await page.click('[data-opstab="add-card"]');
  await page.click('[data-picktoggle="card"]');
  await sleep(200);
  await page.type("[data-picksearch]", "au-");
  await page.click('[data-pick="222222222"]');
  await sleep(200);
  check((await value(page, '[data-card="cardAcc"]')) === "222222222", "Add Card: choice fills the ID field");
  check((await text(page, '[data-picktoggle="card"]')).includes("AU-gamb-02"), "button shows the chosen account");
  check(!(await page.$("[data-pickrow]")), "single choice closes the list");
  await page.click('[data-card="cardAcc"]', { clickCount: 3 });
  await page.type('[data-card="cardAcc"]', "987654321");
  check((await text(page, '[data-picktoggle="card"]')).startsWith("Choose account"), "typed unknown ID: button stops showing the old name");

  await page.click('[data-picktoggle="card"]');
  await sleep(200);
  check(await page.evaluate(() => !(window as any).__xss && !document.querySelector("#ar-modal img[src=x]")), "account name with HTML stays text");
  await (await page.$("#ar-modal"))!.screenshot({ path: resolve(import.meta.dir, "picker-card.png") });
  check(!errors.length, "no JS errors " + errors.join(" | "));
  await page.close();
}

/* ---- no __accessToken: bootloader fallback ---- */
{
  const { page, errors, graph } = await open("fallback");
  await page.click('[data-opstab="bm-link"]');
  check(graph.length === 0, "no token: nothing requested before the list is opened");
  await page.click('[data-picktoggle="link"]');
  await sleep(600);
  check((await page.$$("[data-pickrow]")).length === 3 && graph[0].includes("access_token=EAAIfallback"), "list loads with the fallback token");
  await page.type("[data-picksearch]", "act_222222222");
  check((await shown(page)) === 1, "search accepts the act_ prefix");
  await page.click('[data-opstab="pause"]');
  await page.type("#pause-pattern", "test");
  await page.click('[data-opstab="pause"]');
  await page.click('[data-opsact="pause-preview"]');
  await sleep(600);
  const camp = graph.filter((u) => u.includes("/campaigns"));
  check(camp.length === 3 && camp.every((u) => u.includes("access_token=EAAIfallback")) && (await text(page, "#ar-modal")).includes("Found 3 matching"), "Bulk Pause uses the same fallback token");
  check(!errors.length, "no JS errors " + errors.join(" | "));
  await page.close();
}

/* ---- accounts arrive while the user is typing ---- */
{
  const { page, errors } = await open("fallback", 700);
  await page.click('[data-opstab="add-card"]');
  await page.click('[data-picktoggle="card"]');
  await page.click('[data-card="cardNumber"]');
  await page.type('[data-card="cardNumber"]', "4111111111111111", { delay: 150 });
  await sleep(500);
  check((await page.$$("[data-pickrow]")).length === 3 && (await value(page, '[data-card="cardNumber"]')) === "4111111111111111", "typing survives the list arriving");
  check(await page.evaluate(() => document.activeElement?.getAttribute("data-card") === "cardNumber"), "focus stays in the card field");
  check(!errors.length, "no JS errors " + errors.join(" | "));
  await page.close();
}

/* ---- no token at all ---- */
{
  const { page, errors, graph } = await open("none");
  await page.click('[data-opstab="bm-link"]');
  await page.click('[data-picktoggle="link"]');
  await sleep(600);
  const all = await text(page, "#ar-modal");
  check(graph.length === 0 && all.includes("type the ID by hand"), "no token: says to type the ID, calls nothing");
  await page.type("#link-ids", "444444444");
  check((await text(page, "#link-count")) === "1 ID", "manual entry still works");
  check(!errors.length, "no JS errors " + errors.join(" | "));
  await page.close();
}

await browser.close();
process.exit(fails ? 1 : 0);
