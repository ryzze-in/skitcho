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

const version = await page.locator(".version-label").innerText();
if (!/^v\d+\.\d+\.\d+$/.test(version)) {
  errors.push(`unexpected version label: ${version}`);
}
await page.screenshot({ path: join(root, "docs", "screen-start.png") });

// Start the local demo machine. It automatically loads the sample flower.
await page.getByRole("button", { name: /Demo mode/ }).first().click();
await page.waitForTimeout(1500);

// Exercise the transform controls and reset them before the documented run.
await page.locator('button[title="Rotate 90° clockwise"]').click();
await page.locator(".angle-slider").fill("30");
await page.locator('button[title^="Increase"]').click();
await page.locator('button[title="Horizontal mirror (left ↔ right)"]').click();
await page.waitForTimeout(250);
await page.locator(".transform-toolbar").getByRole("button", { name: /Reset/ }).click();
await page.waitForTimeout(250);

await page.getByRole("button", { name: /Transfer design/ }).click();
await page.waitForSelector(".upload-overlay", { state: "detached", timeout: 15000 });
await page.locator(".toast").waitFor({ state: "detached", timeout: 9000 }).catch(() => {});
await page.waitForTimeout(300);
await page.screenshot({ path: join(root, "docs", "screen-uploaded.png") });

await page.getByRole("button", { name: /Check hoop/ }).click();
await page.waitForTimeout(4000);
await page.getByRole("button", { name: /Start sewing/ }).click();
await page.waitForTimeout(1500);
await page.locator(".toast").waitFor({ state: "detached", timeout: 9000 }).catch(() => {});
await page.waitForTimeout(2500);
await page.screenshot({ path: join(root, "docs", "screen-sewing.png") });

await page.getByRole("button", { name: "Pause", exact: true }).click();
await page.locator(".toast").waitFor({ state: "detached", timeout: 9000 }).catch(() => {});
await page.waitForTimeout(300);
await page.screenshot({ path: join(root, "docs", "screen-paused.png") });

// Nudge the paused needle forward and back before resuming.
const stitchBefore = await page.locator(".progress-caption span").first().innerText();
await page.locator('.nudge-btn[title="10 stitches forward"]').click();
await page.waitForTimeout(500);
const stitchAfterForward = await page.locator(".progress-caption span").first().innerText();
await page.locator('.nudge-btn[title="5 stitches back"]').click();
await page.waitForTimeout(500);
const stitchAfterBack = await page.locator(".progress-caption span").first().innerText();
console.log("nudge:", stitchBefore, "→", stitchAfterForward, "→", stitchAfterBack);
await page.locator(".toast").waitFor({ state: "detached", timeout: 9000 }).catch(() => {});
await page.screenshot({ path: join(root, "docs", "screen-nudge.png") });
await page.getByRole("button", { name: /Resume sewing/ }).click();
await page.waitForTimeout(1500);
await page.locator(".toast").waitFor({ state: "detached", timeout: 9000 }).catch(() => {});

// Exercise the error panel and stitch rollback UI.
await page.locator(".machine-details summary").click();
await page.getByRole("button", { name: /Simulate test error/ }).click();
await page.locator(".toast").waitFor({ state: "detached", timeout: 9000 }).catch(() => {});
await page.locator(".monitor").evaluate((element) => {
  element.scrollTop = element.scrollHeight;
});
await page.waitForTimeout(300);
await page.screenshot({ path: join(root, "docs", "screen-error.png") });

// Open the diagnostics view with raw context and error history.
await page.getByRole("button", { name: /Details & diagnostics/ }).click();
await page.waitForTimeout(500);
await page.screenshot({ path: join(root, "docs", "screen-diagnostics.png") });
await page.locator(".diagnostics-modal .modal-foot .btn-soft").click();
await page.waitForTimeout(250);

// Switch to German and verify the version footer stays visible.
await page.locator(".lang-btn").click();
await page.waitForTimeout(500);
const germanLabels = await page.locator(".workflow-label").allTextContents();
if (!germanLabels.includes("Verbinden")) {
  errors.push(`German workflow labels missing: ${germanLabels.join(", ")}`);
}
if ((await page.locator(".version-label").innerText()) !== version) {
  errors.push("version label changed when switching language");
}
await page.screenshot({ path: join(root, "docs", "screen-german.png") });

// Switch back to English, then try the light theme.
await page.locator(".lang-btn").click();
await page.waitForTimeout(400);
await page.locator(".footer-tools .icon-btn").first().click();
await page.waitForTimeout(400);
if ((await page.locator("html").getAttribute("data-theme")) !== "light") {
  errors.push("light theme toggle did not apply");
}
if ((await page.locator(".version-label").innerText()) !== version) {
  errors.push("version label disappeared in light theme");
}
await page.screenshot({ path: join(root, "docs", "screen-light.png") });
await page.locator(".footer-tools .icon-btn").first().click();
await page.waitForTimeout(300);

console.log("version:", version);
console.log("errors:", errors.length ? errors.join("\n") : "none");
if (errors.length) process.exitCode = 1;
await app.close();
