/**
 * Renders the SVG scenes to JPEG for the "Describe images" activity.
 * Usage: node scripts/render-describe-images.mjs
 * JPEG works everywhere and the AI can read it.
 */
import { mkdir, writeFile } from "node:fs/promises";
import { chromium } from "playwright";
import { SCENES } from "./describe-scenes.mjs";

const out = new URL("../public/images/describe/", import.meta.url);
await mkdir(out, { recursive: true });
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 800, height: 560 } });
for (const [id, svg] of Object.entries(SCENES)) {
  await page.setContent(`<html><body style="margin:0">${svg}</body></html>`);
  const jpg = await page.screenshot({ type: "jpeg", quality: 82 });
  await writeFile(new URL(`${id}.jpg`, out), jpg);
  console.log(id, jpg.length);
}
await browser.close();
