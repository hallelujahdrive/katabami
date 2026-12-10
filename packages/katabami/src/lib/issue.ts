import {
	createIssues as createBaseIssues,
	flattenIssues,
	getIssueMessage,
	setDefaultFormatter,
	unflattenIssues as unflattenBaseIssues,
} from "@katabami/issues";
import type {
	CodecWithIssues,
	UnflattenedIssuesFromCodec,
} from "../types/decoder";
import type { IssueMessageKeys, TypeKeys } from "../types/format";
import type {
	_Issues,
	Issue,
	Issues,
	IssueType,
	UnflattenedIssues,
	UnflattenedIssuesFromFlattened,
} from "../types/issue";
import type { Primitive } from "../types/primitive";
import type { StandardSchemaV1 } from "../types/standardSchema";
import { defaultFormatter } from "./format";

setDefaultFormatter(defaultFormatter);

export { flattenIssues, getIssueMessage };

/**
 * Same functions as `@katabami/issues`. These signatures only add autocomplete
 * for Katabami message and type keys, plus the codec overload of
 * {@link unflattenIssues}.
 */
type CreateIssues = {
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
	<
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
	 * Message keys autocomplete {@link IssueMessageKeys}. Any other string is
	 * still accepted. Variable values autocomplete {@link TypeKeys}.
	 * @template T - The type of the issues.
	 * @template Msg - The message of the issues.
	 * @template Vars - The variables of the issues.
	 * @param {T} type - The type of the issues.
	 * @param {Msg} message - The message of the issue.
	 * @param {Vars} [vars] - The variables of the issue.
	 * @returns {Issues<Issue<T, Msg, Vars>>} The issues.
	 */
	<
		T extends IssueType,
		const Msg extends IssueMessageKeys | (string & {}) =
			| IssueMessageKeys
			| (string & {}),
		Vars extends Record<string, Primitive | TypeKeys> | undefined = undefined,
	>(
		type: T,
		message: Msg,
		vars?: Vars,
	): Issues<Issue<T, Msg, Vars>>;
};

type UnflattenIssues = {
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
	<T extends readonly StandardSchemaV1.Issue[]>(
		flattened: [number] extends [T["length"]] ? T : never,
	): UnflattenedIssues;
	/**
	 * Restores literal paths from a finite flattened tuple.
	 */
	<T extends readonly StandardSchemaV1.Issue[]>(
		flattened: [number] extends [T["length"]] ? never : T,
	): UnflattenedIssuesFromFlattened<T>;
	/**
	 * Restores paths from a decoder or encoder type.
	 * @template D - The decoder or encoder whose issue paths should be preserved.
	 */
	<D extends CodecWithIssues>(
		flattened: ReadonlyArray<StandardSchemaV1.Issue>,
	): UnflattenedIssuesFromCodec<D>;
};

export const createIssues = createBaseIssues as unknown as CreateIssues;
export const unflattenIssues =
	unflattenBaseIssues as unknown as UnflattenIssues;
