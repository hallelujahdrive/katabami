import type { Issue as IssueBase, IssueType } from "@katabami/issues";
import type { IssueMessageKeys, TypeKeys } from "./format";
import type { Primitive } from "./primitive";

export type {
	_Issues,
	AsIssues,
	CodecIssue,
	FlattenedIssues,
	FormattedIssue,
	Formatter,
	IssueLabel,
	IssueLabelOf,
	Issues,
	IssuesObject,
	IssuesOfType,
	IssueType,
	MergeIssues,
	UnflattenedIssues,
	UnflattenedIssuesFromFlattened,
	UnflattenedIssuesOf,
} from "@katabami/issues";

/**
 * Failure metadata attached to an issues tree.
 *
 * Same shape as `@katabami/issues`' `Issue`. Defaults autocomplete Katabami's
 * `issue.*` message keys. `@katabami/issues` itself accepts any string.
 */
export type Issue<
	T extends IssueType = IssueType,
	Msg extends string = IssueMessageKeys | (string & {}),
	Vers extends Record<string, Primitive | TypeKeys> | undefined =
		| Record<string, Primitive>
		| undefined,
> = IssueBase<T, Msg, Vers>;

export type UnionContainerIssues = Issue<
	"union",
	"issue.invalidUnion",
	undefined
>;
