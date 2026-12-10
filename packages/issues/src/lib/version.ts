/**
 * Keep this equal to `package.json`'s `version`.
 * `pnpm version` rewrites it via `scripts/sync-version.mjs`.
 */
export const ISSUES_VERSION = "0.6.0-beta.3";

const installedVersionKey = Symbol.for("@katabami/issues");

type InstalledVersionGlobal = typeof globalThis & {
	[installedVersionKey]?: string;
};

/**
 * Issue metadata lives in this package's WeakMap. Another loaded version has
 * its own map, so `getIssueMessage` cannot read issues created by the other
 * copy. The same version may load again; a different version throws.
 */
export function assertSingleIssuesVersion(version: string): void {
	const globalRecord = globalThis as InstalledVersionGlobal;
	const installed = globalRecord[installedVersionKey];
	if (installed != null && installed !== version) {
		throw new Error(
			`Multiple versions of @katabami/issues are loaded (${installed} and ${version}). Each copy keeps issue metadata in its own WeakMap, so getIssueMessage cannot read issues created by the other copy. Deduplicate @katabami/issues to a single version.`,
		);
	}
	globalRecord[installedVersionKey] = version;
}
