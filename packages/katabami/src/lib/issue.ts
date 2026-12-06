import type {
	CodecWithIssues,
	UnflattenedIssuesFromCodec,
} from "../types/decoder";
import type { IssueMessageKeys, TypeKeys } from "../types/format";
import type {
	_Issues,
	FlattenedIssues,
	FormattedIssue,
	Formatter,
	Issue,
	Issues,
	IssueType,
	UnflattenedIssues,
	UnflattenedIssuesFromFlattened,
} from "../types/issue";
import type { Primitive } from "../types/primitive";
import type { StandardSchemaV1 } from "../types/standardSchema";
import { defaultFormatter } from "./format";

/**
 * A weak map to store the issue message string representations.
 */
const weakMap = new WeakMap<object, Issue>();

/**
 * Issues reused for identical {@link createIssues} arguments or identical
 * unflattened trees.
 */
const issuesByKey = new Map<string, object>();

/**
 * Id of an issues object stored in {@link issuesByKey}.
 * Nested issues are compared by this id.
 */
const issueIds = new WeakMap<object, number>();

/**
 * Formatted messages reused by {@link unflattenIssues}.
 */
const formattedMessages = new Map<string, FormattedIssue>();

type IssueGroup = {
	children: NormalizedIssue[];
	message: string;
};

type NormalizedIssue = {
	message: string;
	path: readonly string[];
};

/**
 * An issue whose message is already formatted (e.g. after unflattenIssues).
 * `format()` returns the stored string as-is.
 */
class FormattedIssueMessage implements FormattedIssue {
	readonly type = "formatted";
	readonly vars = undefined;

	constructor(public readonly message: string) {}

	format(): string {
		return this.message;
	}
}

class IssueMessage<
	T extends IssueType,
	Msg extends string = string,
	Vars extends Record<string, Primitive> | undefined =
		| Record<string, Primitive>
		| undefined,
> implements Issue<T, Msg, Vars> {
	constructor(
		public readonly type: T,
		public readonly message: Msg,
		public readonly vars: Vars,
	) {}

	/**
	 * The string representation of the issue.
	 * @returns {string} The string representation of the issue.
	 */
	format(formatter: Formatter = defaultFormatter): string {
		return formatter(this);
	}
}

/**
 * Creates an issue around a nested issues tree.
 * The tree keeps each child issue, so `getIssueMessage` can read them
 * without a cast. Matching arguments reuse an existing {@link Issues} object.
 * @template T - The type of the issue.
 * @template Msg - The message of the issue.
 * @template Vars - The variables of the issue.
 * @template Children - The nested issues tree.
 * @param {T} type - The type of the issue.
 * @param {Msg} message - The message of the issue.
 * @param {Vars} vars - The variables of the issue.
 * @param {Children} issues - The nested issues. An object, an array, or an existing issues tree.
 * @returns The nested tree labeled with this issue.
 */
export function createIssues<
	T extends IssueType,
	const Msg extends IssueMessageKeys | (string & {}) =
		| IssueMessageKeys
		| (string & {}),
	Vars extends Record<string, Primitive | TypeKeys> | undefined = undefined,
	const Children extends object = Record<never, never>,
>(
	type: T,
	message: Msg,
	vars: undefined | Vars,
	issues: Children,
): _Issues<Children, Issue<T, Msg, Vars>>;
/**
 * Creates issues.
 * Matching arguments reuse an existing {@link Issues} object.
 * @template T - The type of the issues.
 * @template Msg - The message of the issues.
 * @template Vars - The variables of the issues.
 * @param {T} type - The type of the issues.
 * @param {Msg} message - The message of the issue.
 * @param {Vars} [vars] - The variables of the issue.
 * @returns {Issues<Issue<T, Msg, Vars>>} The issues.
 */
export function createIssues<
	T extends IssueType,
	const Msg extends IssueMessageKeys | (string & {}) =
		| IssueMessageKeys
		| (string & {}),
	Vars extends Record<string, Primitive | TypeKeys> | undefined = undefined,
>(type: T, message: Msg, vars?: Vars): Issues<Issue<T, Msg, Vars>>;
export function createIssues<
	T extends IssueType,
	const Msg extends IssueMessageKeys | (string & {}) =
		| IssueMessageKeys
		| (string & {}),
	Vars extends Record<string, Primitive | TypeKeys> | undefined = undefined,
	const Children extends object = Record<never, never>,
>(
	type: T,
	message: Msg,
	vars?: Vars,
	issues?: Children,
): _Issues<Children, Issue<T, Msg, Vars>> {
	const key = createIssuesKey(type, message, vars, issues);
	if (key != null) {
		const cached = issuesByKey.get(key);
		if (cached != null) return cached as _Issues<Children, Issue<T, Msg, Vars>>;
	}

	const _issues = copyIssues(issues);
	weakMap.set(_issues, new IssueMessage(type, message, copyVars(vars)));

	if (key != null) {
		issueIds.set(_issues, issuesByKey.size);
		issuesByKey.set(key, _issues);
	}

	return _issues as _Issues<Children, Issue<T, Msg, Vars>>;
}

/**
 * Flattens the issues into an array of Standard Schema issues.
 * Paths stay literal, so {@link unflattenIssues} can restore the tree
 * without a generic. Messages are formatter output.
 * @template T - The source issues tree.
 * @param {T} issues - The issues to flatten.
 * @param {Formatter} [formatter] - The formatter to use.
 * @returns {FlattenedIssues<T>} The flattened issues.
 */
export function flattenIssues<T extends Issues>(
	issues: T,
	formatter?: Formatter,
): FlattenedIssues<T> {
	return flattenIssuesHelper(
		issues,
		undefined,
		formatter,
	) as FlattenedIssues<T>;
}

/**
 * Gets the issue message for the issues.
 * @template T - The type of the issues.
 * @param {T | undefined} issues - The issues to get the issue message for.
 * @returns The issue metadata for the issues (FormattedIssue after unflattenIssues).
 */
export function getIssueMessage<T extends object>(
	issues: T | undefined,
): T extends _Issues<infer _, infer I> ? I | undefined : undefined {
	if (issues == null)
		return undefined as T extends _Issues<infer _, infer I>
			? I | undefined
			: undefined;

	return weakMap.get(issues) as T extends _Issues<infer _, infer I>
		? I | undefined
		: undefined;
}

/**
 * Rebuilds an Issues tree from flattened Standard Schema issues and restores
 * WeakMap entries so getIssueMessage can read the pre-formatted messages.
 * Matching flattened issues reuse an existing {@link Issues} tree.
 *
 * Paths on the flattened list restore the tree, including a union tuple.
 * A finite tuple keeps those paths. An open array becomes
 * {@link UnflattenedIssues}. Pass `typeof decoder` or `typeof encoder` when
 * the list has no literal paths: `unflattenIssues<typeof decoder>(flattened)`.
 *
 * Messages are already formatter output, so
 * `getIssueMessage(issues)?.message` is always `string`.
 *
 * The open-array overload comes first and returns a non-recursive type. A
 * contextual type such as `decoder.map((issues) => unflattenIssues(issues))`
 * would otherwise infer the callback result by expanding the tuple
 * reconstruction.
 *
 * @param flattened - The flattened issues.
 * @returns The reconstructed issues tree.
 */
export function unflattenIssues<T extends readonly StandardSchemaV1.Issue[]>(
	flattened: [number] extends [T["length"]] ? T : never,
): UnflattenedIssues;
/**
 * Restores literal paths from a finite flattened tuple.
 */
export function unflattenIssues<T extends readonly StandardSchemaV1.Issue[]>(
	flattened: [number] extends [T["length"]] ? never : T,
): UnflattenedIssuesFromFlattened<T>;
/**
 * Restores paths from a decoder or encoder type.
 * @template D - The decoder or encoder whose issue paths should be preserved.
 */
export function unflattenIssues<D extends CodecWithIssues>(
	flattened: ReadonlyArray<StandardSchemaV1.Issue>,
): UnflattenedIssuesFromCodec<D>;
export function unflattenIssues(
	flattened: ReadonlyArray<StandardSchemaV1.Issue>,
): UnflattenedIssues {
	const normalized = flattened.map((issue) => ({
		message: issue.message,
		path: normalizeIssuePath(issue.path),
	}));

	return buildIssuesAt(normalized, 0);
}

function assignIssueChildren(
	target: object,
	children: readonly NormalizedIssue[],
	depth: number,
): void {
	const byKey = new Map<string, NormalizedIssue[]>();

	for (const child of children) {
		const key = child.path[depth];
		if (key == null) continue;

		const bucket = byKey.get(key);
		if (bucket == null) {
			byKey.set(key, [child]);
			continue;
		}

		bucket.push(child);
	}

	const record = target as Record<string, UnflattenedIssues>;
	for (const [key, bucket] of byKey) {
		record[key] = buildIssuesAt(bucket, depth + 1);
	}
}

function buildIssueNode(
	message: string | undefined,
	children: readonly NormalizedIssue[],
	depth: number,
): UnflattenedIssues {
	const result: Record<string, UnflattenedIssues> = {};
	assignIssueChildren(result, children, depth);

	return reuseFormattedIssues(message, result) as UnflattenedIssues;
}

/**
 * Union issues are arrays. `flattenIssues` writes the array message and every
 * member at the same path, in order, and writes each member's descendants
 * before the next member. Several messages at one path become an array again.
 * Deeper issues stay on the member that precedes them, so a union member can
 * keep nested object or array issues.
 */
function buildIssuesAt(
	issues: readonly NormalizedIssue[],
	depth: number,
): UnflattenedIssues {
	const groups: IssueGroup[] = [];
	const leading: NormalizedIssue[] = [];

	for (const issue of issues) {
		if (issue.path.length === depth) {
			groups.push({ children: [], message: issue.message });
			continue;
		}

		if (issue.path.length < depth) continue;

		const current = groups[groups.length - 1];
		if (current == null) {
			leading.push(issue);
			continue;
		}

		current.children.push(issue);
	}

	const head = groups[0];
	if (head != null && groups.length > 1) {
		const restored = groups
			.slice(1)
			.map((member) => buildIssueNode(member.message, member.children, depth));

		assignIssueChildren(restored, [...leading, ...head.children], depth);

		return reuseFormattedIssues(
			head.message,
			restored,
		) as unknown as UnflattenedIssues;
	}

	return buildIssueNode(
		head?.message,
		head == null ? leading : [...leading, ...head.children],
		depth,
	);
}

function childId(child: unknown): string | undefined {
	if (typeof child !== "object" || child == null) return undefined;

	const id = issueIds.get(child);
	if (id == null) return undefined;

	return String(id);
}

function comparePropertyKeys(left: string, right: string): number {
	if (left < right) return -1;
	if (left > right) return 1;
	return 0;
}

function copyIssues<T extends object>(issues: T | undefined): T {
	if (issues == null) return {} as T;
	if (Array.isArray(issues)) return [...issues] as unknown as T;

	const record = issues as Record<string, unknown>;
	const copy: Record<string, unknown> = {};
	for (const key of Object.keys(record)) {
		copy[key] = record[key];
	}

	return copy as T;
}

function copyVars<T>(vars: T): T {
	if (typeof vars !== "object" || vars == null || Array.isArray(vars)) {
		return vars;
	}

	return { ...vars } as T;
}

function createIssuesKey(
	type: string,
	message: string,
	vars: object | undefined,
	issues: object | undefined,
): string | undefined {
	const encodedVars = encodeVars(vars);
	if (encodedVars == null) return undefined;

	const encodedTree = encodeIssuesTree(issues);
	if (encodedTree == null) return undefined;

	return encodeList([type, message, encodedVars, encodedTree]);
}

function encodeArrayExtras(issues: readonly unknown[]): string | undefined {
	const extras: string[] = [];
	const keys = Object.keys(issues)
		.filter((key) => !isArrayIndex(key, issues.length))
		.sort(comparePropertyKeys);

	for (const key of keys) {
		const child = (issues as unknown as Record<string, unknown>)[key];
		if (child == null) {
			extras.push(encodeList([key, ""]));
			continue;
		}

		const id = childId(child);
		if (id == null) return undefined;
		extras.push(encodeList([key, id]));
	}

	return encodeList(extras);
}

function encodeIssuesTree(issues: object | undefined): string | undefined {
	if (
		issues == null ||
		(!Array.isArray(issues) && Object.keys(issues).length === 0)
	) {
		return "object:0";
	}

	if (Array.isArray(issues)) {
		const ids: string[] = [];
		for (const child of issues) {
			const id = childId(child);
			if (id == null) return undefined;
			ids.push(id);
		}

		return `array:${encodeList(ids)}`;
	}

	const entries: string[] = [];
	for (const key of Object.keys(issues).sort(comparePropertyKeys)) {
		const child = (issues as Record<string, unknown>)[key];
		if (child == null) {
			entries.push(encodeList([key, ""]));
			continue;
		}

		const id = childId(child);
		if (id == null) return undefined;
		entries.push(encodeList([key, id]));
	}

	return `object:${encodeList(entries)}`;
}

function encodeList(parts: readonly string[]): string {
	let encoded = String(parts.length);
	for (const part of parts) {
		encoded += `:${String(part.length)}:${part}`;
	}

	return encoded;
}

function encodePrimitive(value: unknown): string | undefined {
	if (value === null) return "null";

	switch (typeof value) {
		case "boolean":
			return value ? "true" : "false";
		case "number":
			if (Number.isNaN(value)) return "nan";
			return `n:${Object.is(value, -0) ? 0 : value}`;
		case "string":
			return `s:${value}`;
		default:
			return undefined;
	}
}

function encodeVars(vars: object | undefined): string | undefined {
	if (vars == null) return "";
	if (Array.isArray(vars)) return undefined;

	const entries: string[] = [];
	for (const key of Object.keys(vars).sort(comparePropertyKeys)) {
		const encoded = encodePrimitive((vars as Record<string, unknown>)[key]);
		if (encoded == null) return undefined;
		entries.push(encodeList([key, encoded]));
	}

	return encodeList(entries);
}

function flattenIssuesHelper(
	issues: Issues,
	path?: ReadonlyArray<number | string>,
	formatter?: Formatter,
): ReadonlyArray<StandardSchemaV1.Issue> {
	const flattenedIssues: StandardSchemaV1.Issue[] = [];

	const message = getIssueMessage(issues)?.format(formatter);
	if (message != null) {
		flattenedIssues.push({
			message,
			path,
		});
	}

	if (Array.isArray(issues)) {
		for (const issue of issues) {
			flattenedIssues.push(...flattenIssuesHelper(issue, path, formatter));
		}

		return flattenedIssues;
	}

	for (const [key, value] of Object.entries(issues)) {
		if (value == null) continue;
		flattenedIssues.push(
			...flattenIssuesHelper(value, [...(path ?? []), key], formatter),
		);
	}

	return flattenedIssues;
}

function formattedIssuesKey(
	message: string | undefined,
	issues: object,
): string | undefined {
	const encodedTree = encodeIssuesTree(issues);
	if (encodedTree == null) return undefined;

	const extras = Array.isArray(issues) ? encodeArrayExtras(issues) : "";
	if (extras == null) return undefined;

	return encodeList([
		"formatted",
		message ?? "",
		message == null ? "0" : "1",
		encodedTree,
		extras,
	]);
}

function isArrayIndex(key: string, length: number): boolean {
	const index = Number(key);
	return (
		Number.isInteger(index) &&
		index >= 0 &&
		index < length &&
		String(index) === key
	);
}

function normalizeIssuePath(
	path: StandardSchemaV1.Issue["path"],
): readonly string[] {
	if (path == null) return [];

	return path.map((segment) => normalizePathSegment(segment));
}

function normalizePathSegment(
	segment: PropertyKey | StandardSchemaV1.PathSegment,
): string {
	if (typeof segment === "object" && segment != null && "key" in segment) {
		return String(segment.key);
	}

	return String(segment);
}

function reuseFormattedIssues<T extends object>(
	message: string | undefined,
	issues: T,
): T {
	const key = formattedIssuesKey(message, issues);
	if (key != null) {
		const cached = issuesByKey.get(key);
		if (cached != null) return cached as T;
	}

	if (message != null) weakMap.set(issues, reuseFormattedMessage(message));

	if (key != null) {
		issueIds.set(issues, issuesByKey.size);
		issuesByKey.set(key, issues);
	}

	return issues;
}

function reuseFormattedMessage(message: string): FormattedIssue {
	const cached = formattedMessages.get(message);
	if (cached != null) return cached;

	const created = new FormattedIssueMessage(message);
	formattedMessages.set(message, created);
	return created;
}
