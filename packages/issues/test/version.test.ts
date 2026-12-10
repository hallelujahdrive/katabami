import { readFileSync } from "node:fs";
import { describe, expect, test } from "vitest";
import { assertSingleIssuesVersion, ISSUES_VERSION } from "../src/lib/version";

const installedVersionKey = Symbol.for("@katabami/issues");

type InstalledVersionGlobal = typeof globalThis & {
	[installedVersionKey]?: string;
};

describe("assertSingleIssuesVersion", () => {
	test("matches package.json", () => {
		const manifest = JSON.parse(
			readFileSync(new URL("../package.json", import.meta.url), "utf8"),
		) as { version: string };

		expect(ISSUES_VERSION).toBe(manifest.version);
	});

	test("records the first loaded version", () => {
		withInstalledVersion(undefined, () => {
			assertSingleIssuesVersion("0.5.0");

			expect(readInstalledVersion()).toBe("0.5.0");
		});
	});

	test("allows the same version to load again", () => {
		withInstalledVersion("0.5.6", () => {
			expect(() => assertSingleIssuesVersion("0.5.6")).not.toThrow();
			expect(readInstalledVersion()).toBe("0.5.6");
		});
	});

	test("throws when another version is already loaded", () => {
		withInstalledVersion("0.5.6", () => {
			expect(() => assertSingleIssuesVersion("0.5.7")).toThrow(
				/Multiple versions of @katabami\/issues are loaded \(0\.5\.6 and 0\.5\.7\)/,
			);
			expect(() => assertSingleIssuesVersion("0.5.7")).toThrow(/WeakMap/);
			expect(readInstalledVersion()).toBe("0.5.6");
		});
	});
});

function readInstalledVersion(): string | undefined {
	return (globalThis as InstalledVersionGlobal)[installedVersionKey];
}

function withInstalledVersion(
	version: string | undefined,
	run: () => void,
): void {
	const globalRecord = globalThis as InstalledVersionGlobal;
	const previous = globalRecord[installedVersionKey];
	if (version == null) {
		delete globalRecord[installedVersionKey];
	} else {
		globalRecord[installedVersionKey] = version;
	}

	try {
		run();
	} finally {
		if (previous == null) {
			delete globalRecord[installedVersionKey];
		} else {
			globalRecord[installedVersionKey] = previous;
		}
	}
}
