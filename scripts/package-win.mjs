import { spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, readFileSync, renameSync, rmSync, statSync } from "node:fs";
import { join, resolve } from "node:path";

/**
 * electron-builder's winCodeSign download contains macOS symlinks. On Windows
 * systems without symlink privilege, extraction fails before rcedit can set
 * the app icon and version info. This script therefore:
 *   1. packages the app without resource editing,
 *   2. patches Skitcho.exe with resedit-cli (icon, version, product name),
 *   3. builds NSIS/portable from the patched directory.
 *
 * Result: signed-free, correctly branded installers without requiring admin.
 */

const root = resolve(".");
const release = join(root, "release");
const staging = join(root, "release-app-patched");
const finalOut = join(root, "release-build");
const pkg = JSON.parse(readFileSync(join(root, "package.json"), "utf8"));
const version = String(pkg.version);
const appVersion = version.split(".").concat(["0"]).slice(0, 4).join(".");

const run = (command, args) => {
  const result = spawnSync(command, args, {
    cwd: root,
    stdio: "inherit",
    env: { ...process.env, CSC_IDENTITY_AUTO_DISCOVERY: "false" },
  });
  if (result.status !== 0) process.exit(result.status ?? 1);
};

const binOf = (packageName) => {
  const packageJson = JSON.parse(
    readFileSync(join(root, "node_modules", packageName, "package.json"), "utf8"),
  );
  const relative =
    typeof packageJson.bin === "string"
      ? packageJson.bin
      : Object.values(packageJson.bin)[0];
  return join(root, "node_modules", packageName, relative);
};

const runNodeBin = (packageName, args) => {
  run(process.execPath, [binOf(packageName), ...args]);
};


const remove = (path) => rmSync(path, { recursive: true, force: true });

if (!existsSync(join(root, "build", "icon.ico"))) {
  console.error("build/icon.ico fehlt. Bitte zuerst `npm run icons` ausführen.");
  process.exit(1);
}

remove(staging);
remove(finalOut);
mkdirSync(release, { recursive: true });

console.log("\n[1/3] Packing the Electron app …");
runNodeBin("electron-builder", [
  "--win",
  "--dir",
  "--publish",
  "never",
  "--config.directories.output=release",
]);

const unpacked = join(release, "win-unpacked");
if (!existsSync(join(unpacked, "Skitcho.exe"))) {
  console.error("release/win-unpacked/Skitcho.exe wurde nicht erzeugt.");
  process.exit(1);
}

console.log("\n[2/3] Applying icon and version resources …");
cpSync(unpacked, staging, { recursive: true });
const exe = join(staging, "Skitcho.exe");
const patched = join(staging, "Skitcho-patched.exe");
runNodeBin("resedit-cli", [
  exe,
  "--out",
  patched,
  "--delete-allicon",
  "--icon",
  `1,${join(root, "build", "icon.ico")}`,
  "--product-name",
  "Skitcho",
  "--product-version",
  appVersion,
  "--file-version",
  appVersion,
  "--file-description",
  "Skitcho - Brother Skitch PP1 controller",
  "--company-name",
  "ryzze.in",
  "--internal-name",
  "Skitcho",
  "--original-filename",
  "Skitcho.exe",
]);
renameSync(patched, exe);

console.log("\n[3/3] Building installer and portable exe …");
const targets = process.argv.includes("--portable-only") ? ["portable"] : ["nsis", "portable"];
runNodeBin("electron-builder", [
  "--win",
  ...targets,
  "--publish",
  "never",
  "--prepackaged",
  staging,
  "--config.directories.output=release-build",
]);

// Keep the unpacked app branded too, and publish the distributables in release/.
cpSync(exe, join(unpacked, "Skitcho.exe"));
let allCopied = true;
const copyPublished = (source, target) => {
  try {
    cpSync(source, target);
    return true;
  } catch (error) {
    allCopied = false;
    console.warn(
      `  ! ${target} ist gerade in Benutzung. Das neue Artefakt bleibt unter ${source}.`,
    );
    return false;
  }
};
for (const name of ["latest.yml"]) {
  const from = join(finalOut, name);
  if (existsSync(from)) copyPublished(from, join(release, name));
}
for (const entry of ["Skitcho-Setup-" + version + ".exe", "Skitcho-" + version + "-portable.exe"]) {
  const from = join(finalOut, entry);
  if (existsSync(from)) {
    if (copyPublished(from, join(release, entry))) {
      console.log(`  • ${entry} (${(statSync(from).size / 1024 / 1024).toFixed(1)} MB)`);
    }
  }
}
for (const file of ["Skitcho-Setup-" + version + ".exe.blockmap"]) {
  const from = join(finalOut, file);
  if (existsSync(from)) copyPublished(from, join(release, file));
}

if (allCopied) {
  remove(staging);
  remove(finalOut);
} else {
  console.warn(
    `\nEinige Dateien waren gesperrt. Die frischen Builds liegen in ${finalOut}; bitte die laufende Skitcho-Instanz schließen und erneut kopieren.`,
  );
}
console.log(`\nFertig. Artefakte liegen in ${release}`);
