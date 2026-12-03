#!/usr/bin/env node
/**
 * Submits all canonical NPIGrid URLs to IndexNow (Bing / Yandex / IndexNow API).
 * Usage: node scripts/ping-indexnow.mjs
 */

const HOST = "npigrid.com";
const KEY = "d6d485d6745f5758552137cb3da5ba16";
const KEY_LOCATION = `https://${HOST}/${KEY}.txt`;

const URL_LIST = [
  "https://npigrid.com/",
  "https://npigrid.com/npi-luhn-validator",
  "https://npigrid.com/taxonomy-codes",
  "https://npigrid.com/edi-835-viewer",
  "https://npigrid.com/edi-837-to-csv",
  "https://npigrid.com/carc-rarc-codes",
  "https://npigrid.com/methodology",
  "https://npigrid.com/about",
  "https://npigrid.com/privacy",
  "https://npigrid.com/terms",
  "https://npigrid.com/contact",
];

async function main() {
  const payload = {
    host: HOST,
    key: KEY,
    keyLocation: KEY_LOCATION,
    urlList: URL_LIST,
  };

  const response = await fetch("https://api.indexnow.org/indexnow", {
    method: "POST",
    headers: { "Content-Type": "application/json; charset=utf-8" },
    body: JSON.stringify(payload),
  });

  const text = await response.text().catch(() => "");
  console.log(`IndexNow response: HTTP ${response.status} ${response.statusText}`);
  if (text) console.log(text);

  if (!response.ok && response.status !== 202) {
    process.exitCode = 1;
  }
}

main().catch((err) => {
  console.error("IndexNow submission failed:", err);
  process.exitCode = 1;
});
