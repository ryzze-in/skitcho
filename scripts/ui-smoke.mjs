import { _electron as electron } from "playwright-core";
import { mkdtemp, mkdir } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const root = resolve(".");
const userData = await mkdtemp(join(tmpdir(), "skitcho-smoke-"));
await mkdir(join(root, "docs"), { recursive: true });

const app = await electron.launch({
  args: ["."],
  cwd: root,
  env: {
    ...process.env,
    SKITCHO_USER_DATA: userData,
  },
});

const errors = [];
const page = await app.firstWindow();
page.on("console", (message) => {
  if (message.type() === "error") errors.push(`console: ${message.text()}`);
});
page.on("pageerror", (error) => errors.push(`pageerror: ${error.message}`));
await page.waitForSelector(".app-shell");
await page.waitForTimeout(700);
await page.screenshot({ path: join(root, "docs", "screen-start.png") });

// Start the local demo machine. It automatically loads the sample flower.
await page.getByRole("button", { name: /Demo-Modus starten/ }).first().click();
await page.waitForTimeout(1500);

// Exercise the transform controls and reset them before the documented run.
await page.locator('button[title="Um 90° im Uhrzeigersinn drehen"]').click();
await page.locator('.angle-slider').fill('30');
await page.locator('button[title^="Vergrößern"]').click();
await page.locator('button[title="Horizontal spiegeln (links ↔ rechts)"]').click();
await page.waitForTimeout(250);
await page.getByRole("button", { name: /Zurücksetzen/ }).click();
await page.waitForTimeout(250);

await page.getByRole("button", { name: /Design übertragen/ }).click();
await page.waitForSelector(".upload-overlay", { state: "detached", timeout: 15000 });
await page.locator(".toast").waitFor({ state: "detached", timeout: 9000 }).catch(() => {});
await page.waitForTimeout(300);
await page.screenshot({ path: join(root, "docs", "screen-uploaded.png") });

await page.getByRole("button", { name: /Rahmen prüfen/ }).click();
await page.waitForTimeout(4000);
await page.getByRole("button", { name: /Sticken starten/ }).click();
await page.waitForTimeout(1500);
await page.locator(".toast").waitFor({ state: "detached", timeout: 9000 }).catch(() => {});
await page.waitForTimeout(2500);
await page.screenshot({ path: join(root, "docs", "screen-sewing.png") });

await page.getByRole("button", { name: /Pausieren/ }).click();
await page.locator(".toast").waitFor({ state: "detached", timeout: 9000 }).catch(() => {});
await page.waitForTimeout(300);
await page.screenshot({ path: join(root, "docs", "screen-paused.png") });

// Nudge the paused needle forward and back before resuming.
const stitchBefore = await page.locator(".progress-caption span").first().innerText();
await page.locator('.nudge-btn[title="10 Stiche vor"]').click();
await page.waitForTimeout(500);
const stitchAfterForward = await page.locator(".progress-caption span").first().innerText();
await page.locator('.nudge-btn[title="5 Stiche zurück"]').click();
await page.waitForTimeout(500);
const stitchAfterBack = await page.locator(".progress-caption span").first().innerText();
console.log("nudge:", stitchBefore, "→", stitchAfterForward, "→", stitchAfterBack);
await page.locator(".toast").waitFor({ state: "detached", timeout: 9000 }).catch(() => {});
await page.screenshot({ path: join(root, "docs", "screen-nudge.png") });
await page.getByRole("button", { name: /Weitersticken/ }).click();
await page.waitForTimeout(1500);
await page.locator(".toast").waitFor({ state: "detached", timeout: 9000 }).catch(() => {});

// Exercise the error panel and stitch rollback UI.
await page.locator(".machine-details summary").click();
await page.getByRole("button", { name: /Testfehler auslösen/ }).click();
await page.locator(".toast").waitFor({ state: "detached", timeout: 9000 }).catch(() => {});
await page.locator(".monitor").evaluate((element) => {
  element.scrollTop = element.scrollHeight;
});
await page.waitForTimeout(300);
await page.screenshot({ path: join(root, "docs", "screen-error.png") });

// Open the new diagnostics view with raw context and error history.
await page.getByRole("button", { name: /Details & Diagnose/ }).click();
await page.waitForTimeout(500);
await page.screenshot({ path: join(root, "docs", "screen-diagnostics.png") });
await page.getByRole("button", { name: "Schließen", exact: true }).click();
await page.waitForTimeout(250);

console.log("errors:", errors.length ? errors.join("\n") : "none");
if (errors.length) process.exitCode = 1;
await app.close();
