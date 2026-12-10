import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const packageRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const manifestPath = join(packageRoot, "package.json");
const versionPath = join(packageRoot, "src/lib/version.ts");

const manifest = JSON.parse(readFileSync(manifestPath, "utf8"));
if (typeof manifest.version !== "string") {
	throw new Error(`missing version in ${manifestPath}`);
}

const source = readFileSync(versionPath, "utf8");
const declaration = `export const ISSUES_VERSION = "${manifest.version}";`;
const next = source.replace(
	/export const ISSUES_VERSION = "[^"]*";/,
	declaration,
);
if (!next.includes(declaration)) {
	throw new Error(`ISSUES_VERSION was not updated in ${versionPath}`);
}
if (next !== source) {
	writeFileSync(versionPath, next);
}
