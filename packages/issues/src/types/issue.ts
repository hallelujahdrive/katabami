import type { UnionToTuple } from "./helpers";
import type { Primitive } from "./primitive";

/**
 * The formatter function.
 */
export type Formatter = (issue: Issue) => string;

/**
 * One Standard Schema failure (`{ message, path }`).
 * Path entries are property keys or `{ key }` segments.
 */
export interface StandardSchemaIssue {
	/** The error message of the issue. */
	readonly message: string;
	/** The path of the issue, if any. */
	readonly path?:
		| ReadonlyArray<{ readonly key: PropertyKey } | PropertyKey>
		| undefined;
}

declare const labelSymbol: unique symbol;

export type _Issues<T, I> = T &
	([I] extends [never] ? Record<never, never> : IssueLabel<I>);

/**
 * Issues tree for a {@link CodecIssue}.
 *
 * A bare {@link Issue} is read as {@link Issues}<I>. An {@link Issues} tree is
 * returned unchanged, so object and union paths stay on the value.
 */
export type AsIssues<I> = [I] extends [never]
	? never
	: [I] extends [Issue<infer T, infer Msg, infer Vars>]
		? Issues<Issue<T, Msg, Vars>>
		: I;

/**
 * A leaf {@link Issue} or a nested {@link Issues} tree.
 */
export type CodecIssue = Issue | Issues;

/**
 * Standard Schema issue list produced by {@link flattenIssues}.
 *
 * Paths are literals taken from the issues tree. Object and array keys append
 * a segment. A union is a finite tuple, so each member is written at the
 * union's path. {@link unflattenIssues} rebuilds the tree from those paths.
 * Messages are already formatter output (`string`).
 *
 * The default wide {@link Issues} tree stays an open array.
 */
export type FlattenedIssues<I extends Issues = Issues> = [Issues] extends [I]
	? WideFlattenedIssues
	: FlattenIssueTree<I>;

/**
 * Issue whose message is already formatted (e.g. after {@link unflattenIssues}).
 */
export type FormattedIssue = Issue<"formatted", string, undefined>;

/**
 * Failure metadata attached to an issues tree.
 * `getIssueMessage` reads it back off the tree.
 *
 * A leaf stores this metadata as `Issue<"string", "message">`.
 * {@link Issues} derives the tree from it.
 *
 * Message keys and variable values are plain strings. `katabami` re-exports
 * `createIssues` with autocomplete for its message and type keys.
 */
export interface Issue<
	T extends IssueType = IssueType,
	Msg extends string = string,
	Vers extends Record<string, Primitive> | undefined =
		| Record<string, Primitive>
		| undefined,
> {
	/**
	 * Formats the issue message.
	 * @param {Formatter} formatter - The formatter to use.
	 * @returns {string} The formatted issue message.
	 */
	format(formatter?: Formatter): string;
	/**
	 * The message of the issue.
	 */
	readonly message: Msg;
	/**
	 * The type of the issue.
	 */
	readonly type: T;

	/**
	 * Gets the variables of the issue.
	 * @returns {Vers} The variables of the issue.
	 */
	readonly vars: Vers;
}

export interface IssueLabel<I> {
	readonly [labelSymbol]?: I;
}

/**
 * Extracts the issue label stored on an {@link Issues} value (via `_Issues`).
 * Distributes over unions.
 */
export type IssueLabelOf<T> = T extends infer U
	? U extends { readonly [labelSymbol]?: infer L }
		? Exclude<L, undefined>
		: U extends Issue
			? U
			: never
	: never;

/**
 * Issues tree labeled with `I`.
 *
 * The shape follows `I["type"]`: `"union"` is an array, `"array" | "object" |
 * "record"` is an object, and every other type is an empty leaf. The issue
 * type is written once:
 * `Decoder<string, string, Issue<"string", "message">>`.
 *
 * `result.issues` is this tree. Message metadata stays on the label and is
 * read with `getIssueMessage`.
 */
export type Issues<I extends Issue = Issue> = IssuesOfType<I["type"], I>;

export interface IssuesObject {
	readonly [key: string]: IssuesObject | readonly IssuesObject[] | undefined;
}

/**
 * Coarse issues tree for an {@link IssueType}, labeled with `I`.
 * {@link Issues} is this tree when the label is already an {@link Issue}.
 */
export type IssuesOfType<
	T extends IssueType = IssueType,
	I extends Issue = Issue,
> = _Issues<IssueShape<T>, I>;

/**
 * Issue types
 */
// `{} & string` keeps autocomplete, and `CustomIssueType` is `never` until augmented.
// oxlint-disable-next-line typescript/no-redundant-type-constituents
export type IssueType = ({} & string) | CommonIssueType | CustomIssueType;

/**
 * Combines two issue trees so every nested path stays readable.
 *
 * `andThen` and `decodeString` can fail for more than one reason. A plain
 * union hides optional fields that exist on only one member. Merging keeps
 * each field optional and unions the label where paths overlap.
 */
export type MergeIssues<A, B> = MergeIssuesOf<A | B>;

/**
 * Open issues tree reconstructed by {@link unflattenIssues} without a source type.
 * Supports path access such as `issues.foo` / `issues[0]`.
 */
export type UnflattenedIssues = _Issues<
	{ readonly [key: string]: undefined | UnflattenedIssues },
	FormattedIssue
>;

/**
 * Rebuilds an issues tree from flattened `{ message, path }` entries.
 * A finite tuple keeps literal paths. Repeated paths at one depth become a
 * tuple: the first message belongs to the node, and each later message is one
 * member. A union of finite tuples is merged so every member's fields stay
 * readable. An open array falls back to {@link UnflattenedIssues}.
 */
export type UnflattenedIssuesFromFlattened<T> = UnflattenIssueList<T>;

/**
 * {@link Issues} tree with every label replaced by {@link FormattedIssue}.
 * Built by flattening to paths and restoring them, so a union stays a tuple
 * and each member keeps its own keys.
 *
 * `issues.foo?.bar` stays readable when those segments were in the flattened paths.
 */
export type UnflattenedIssuesOf<T> = [T] extends [never]
	? never
	: [Issues] extends [T]
		? UnflattenedIssues
		: T extends Issues
			? UnflattenIssueList<FlattenedIssues<T>>
			: UnflattenedIssues;

type AnyConstituentExtends<Value, Target> = Value extends unknown
	? Value extends Target
		? true
		: false
	: never;

type AsMergedIssues<
	V,
	Deep extends boolean = false,
	Depth extends readonly unknown[] = [],
> = number extends Depth["length"]
	? V
	: Depth["length"] extends 5
		? V
		: [V] extends [never]
			? never
			: HasOpenIndex<V> extends true
				? V
				: HasDistinctKeys<V> extends true
					? MergeIssuesOf<V, Deep, [...Depth, unknown]>
					: Deep extends true
						? NeedsMerge<V> extends true
							? MergeIssuesOf<V, true, [...Depth, unknown]>
							: V
						: V;

/**
 * Common issue types
 */
type CommonIssueType =
	| "array"
	| "boolean"
	| "integer"
	| "literal"
	| "number"
	| "object"
	| "record"
	| "string"
	| "union";

type ConcreteKeys<T> = keyof T extends infer Key
	? Key extends symbol
		? never
		: Key extends number | string
			? string extends Key
				? never
				: number extends Key
					? never
					: Key
			: never
	: never;

type ConstituentHasOpenIndex<T> = string extends keyof T
	? true
	: number extends keyof T
		? true
		: false;

/**
 * Custom issue types
 */
type CustomIssueType = never;

type DefinedPath<P> = [Exclude<P, undefined>] extends [never]
	? undefined
	: Exclude<P, undefined>;

type EmptyShape = Record<never, never>;

type FilterSegment<
	Items,
	Depth extends readonly unknown[],
	Key,
> = Items extends readonly [infer Head extends PathIssue, ...infer Tail]
	? SameSegment<SegmentAt<PathOf<Head>, Depth>, Key> extends true
		? [Head, ...FilterSegment<Tail, Depth, Key>]
		: FilterSegment<Tail, Depth, Key>
	: [];

type FlatIssueAt<Path extends readonly PropertyKey[]> = {
	readonly message: string;
	readonly path: Path["length"] extends 0 ? undefined : Path;
};

/**
 * Flattens an issues tree into `{ message, path }` entries.
 * A finite tuple (a union) repeats `Path`. Object keys append a segment.
 * A `string` or `number` index appends that index once.
 */
type FlattenBranch<
	T,
	Path extends readonly PropertyKey[],
	Depth extends readonly unknown[],
> = Depth["length"] extends 32
	? [FlatIssueAt<Path>]
	: [T] extends [readonly unknown[]]
		? [number] extends [T["length"]]
			? WideFlattenedIssues
			: T extends readonly unknown[]
				? [FlatIssueAt<Path>, ...FlattenTuple<T, Path, Depth>]
				: [FlatIssueAt<Path>]
		: IsRecursiveStringIndex<T> extends true
			? WideFlattenedIssues
			: [FlatIssueAt<Path>, ...FlattenProps<T, Path, Depth>];

type FlattenIndex<
	T,
	Path extends readonly PropertyKey[],
	Depth extends readonly unknown[],
> = string extends keyof T
	? FlattenNode<T[string], [...Path, string], [...Depth, unknown]>
	: number extends keyof T
		? FlattenNode<T[number], [...Path, number], [...Depth, unknown]>
		: [];

type FlattenIssueTree<T> = FlattenNode<T>;

type FlattenKeys<
	Keys,
	T,
	Path extends readonly PropertyKey[],
	Depth extends readonly unknown[],
> = Keys extends readonly [infer Key extends PropertyKey, ...infer Rest]
	? [
			...FlattenNode<
				Key extends keyof T ? T[Key] : never,
				[...Path, Key],
				[...Depth, unknown]
			>,
			...FlattenKeys<Rest, T, Path, Depth>,
		]
	: [];

type FlattenNode<
	T,
	Path extends readonly PropertyKey[] = [],
	Depth extends readonly unknown[] = [],
> = [T] extends [never]
	? []
	: IsAny<T> extends true
		? WideFlattenedIssues
		: [unknown] extends [T]
			? WideFlattenedIssues
			: [undefined] extends [T]
				? FlattenNode<Exclude<T, undefined>, Path, Depth>
				: T extends unknown
					? FlattenBranch<T, Path, Depth>
					: never;

type FlattenProps<
	T,
	Path extends readonly PropertyKey[],
	Depth extends readonly unknown[],
> = [
	...FlattenKeys<UnionToTuple<ConcreteKeys<T>>, T, Path, Depth>,
	...FlattenIndex<T, Path, Depth>,
];

type FlattenTuple<
	T extends readonly unknown[],
	Path extends readonly PropertyKey[],
	Depth extends readonly unknown[],
	Index extends readonly unknown[] = [],
> = Index["length"] extends T["length"]
	? []
	: [
			...FlattenNode<
				Index["length"] extends keyof T ? T[Index["length"]] : never,
				Path,
				Depth
			>,
			...FlattenTuple<T, Path, Depth, [...Index, unknown]>,
		];

type FormattedNode<T> = _Issues<T, FormattedIssue>;

type HasAnyTrue<T> = [true] extends [T] ? true : false;

/**
 * Optional fields on different objects are mutually assignable, so a normal
 * union check treats `{ name?: _ } | { age?: _ }` as one type. Compare keys
 * instead, and merge only when a member has a path the others lack.
 */
type HasDistinctKeys<T> = [T] extends [never]
	? false
	: [T extends unknown ? keyof T : never] extends [keyof T]
		? false
		: true;

type HasMultipleMessages<
	Items,
	Depth extends readonly unknown[],
	Seen extends 0 | 1 = 0,
> = Items extends readonly [infer Head, ...infer Tail]
	? PathLen<PathOf<Head>> extends Depth["length"]
		? Seen extends 1
			? true
			: HasMultipleMessages<Tail, Depth, 1>
		: HasMultipleMessages<Tail, Depth, Seen>
	: false;

type HasOpen<Items> = Items extends readonly [infer Head, ...infer Tail]
	? PathLen<PathOf<Head>> extends "open"
		? true
		: HasOpen<Tail>
	: false;

/**
 * True when any member has a string or numeric index.
 * Those trees are already open, and walking them (`IssuesObject`) does not terminate.
 */
type HasOpenIndex<T> = [T] extends [never]
	? false
	: [true] extends [T extends unknown ? ConstituentHasOpenIndex<T> : never]
		? true
		: false;

type IsAny<T> = 0 extends 1 & T ? true : false;

type IsRecursiveStringIndex<T> = string extends keyof T
	? true extends AnyConstituentExtends<T[string], T>
		? true
		: false
	: false;

type IssueGroup = {
	readonly children: readonly PathIssue[];
};

type IssueShape<T extends IssueType> = T extends "union"
	? readonly IssuesObject[]
	: T extends "array" | "object" | "record"
		? IssuesObject
		: Record<never, never>;

/**
 * Tuple members are not mutually assignable, unlike optional object fields.
 * Used to detect a union of flattened lists before they are restored.
 */
type IsUnion<T, U = T> = [T] extends [never]
	? false
	: T extends unknown
		? [U] extends [T]
			? false
			: true
		: never;

type LiteralKeys<Key> = Key extends string
	? string extends Key
		? never
		: Key
	: Key extends number
		? number extends Key
			? never
			: Key
		: never;

type MapMembers<
	Groups,
	Depth extends readonly unknown[],
> = Groups extends readonly [
	{ readonly children: infer Children },
	...infer Tail,
]
	? [
			UnflattenNodes<
				Children extends readonly PathIssue[] ? Children : [],
				Depth
			>,
			...MapMembers<Tail, Depth>,
		]
	: [];

type MergeIssuesKeyOf<K> = K extends symbol
	? never
	: K extends `${number}` | number
		? K
		: K extends keyof unknown[]
			? never
			: K extends string
				? K
				: never;

type MergeIssuesKeys<T> = MergeIssuesKeyOf<
	T extends unknown ? Exclude<keyof T, typeof labelSymbol> : never
>;

type MergeIssuesNumericLiteralKeys<T> = Extract<
	MergeIssuesKeys<T>,
	`${number}`
>;

type MergeIssuesNumericShape<
	T,
	Deep extends boolean = false,
	Depth extends readonly unknown[] = [],
> = [MergeIssuesNumericLiteralKeys<T>] extends [never]
	? number extends MergeIssuesKeys<T>
		? {
				readonly [key: number]: MergeIssuesValue<T, number> | undefined;
			}
		: unknown
	: {
			readonly [K in MergeIssuesNumericLiteralKeys<T>]?: AsMergedIssues<
				MergeIssuesNumericValue<T, K>,
				Deep,
				Depth
			>;
		};

type MergeIssuesNumericValue<T, K extends `${number}`> = T extends unknown
	? K extends keyof T
		? Exclude<T[K], undefined>
		: number extends keyof T
			? Exclude<T[number], undefined>
			: never
	: never;

type MergeIssuesOf<
	T,
	Deep extends boolean = false,
	Depth extends readonly unknown[] = [],
> = [T] extends [never]
	? never
	: _Issues<MergeIssuesShape<T, Deep, Depth>, IssueLabelOf<T>>;

type MergeIssuesShape<
	T,
	Deep extends boolean = false,
	Depth extends readonly unknown[] = [],
> = [MergeIssuesKeys<T>] extends [never]
	? Record<never, never>
	: MergeIssuesStringShape<T, Deep, Depth> &
			MergeIssuesNumericShape<T, Deep, Depth>;

type MergeIssuesStringKeys<T> = Exclude<
	MergeIssuesKeys<T>,
	`${number}` | number
>;

type MergeIssuesStringPropKey<K> = K extends `${number}` | number | symbol
	? never
	: K extends keyof unknown[]
		? never
		: K extends string
			? K
			: never;

type MergeIssuesStringProps<T> = {
	[K in keyof T as MergeIssuesStringPropKey<K>]: Exclude<T[K], undefined>;
};

type MergeIssuesStringShape<
	T,
	Deep extends boolean = false,
	Depth extends readonly unknown[] = [],
> =
	string extends MergeIssuesKeys<T>
		? {
				readonly [key: string]: MergeIssuesStringValues<T> | undefined;
			}
		: [MergeIssuesStringKeys<T>] extends [never]
			? unknown
			: {
					readonly [K in MergeIssuesStringKeys<T>]?: AsMergedIssues<
						MergeIssuesValue<T, K>,
						Deep,
						Depth
					>;
				};

type MergeIssuesStringValues<T> = T extends unknown
	? MergeIssuesStringProps<T>[keyof MergeIssuesStringProps<T>]
	: never;

type MergeIssuesValue<T, K extends PropertyKey> = T extends unknown
	? K extends keyof T
		? Exclude<T[K], undefined>
		: never
	: never;

/**
 * True when any shared key still hides a field that exists on only one member.
 * Used only when restoring a union of flattened tuples. Open indexes are
 * skipped so the walk cannot follow `IssuesObject`.
 */
type NeedsMerge<
	T,
	Depth extends readonly unknown[] = [],
> = number extends Depth["length"]
	? false
	: Depth["length"] extends 8
		? false
		: [T] extends [never]
			? false
			: HasOpenIndex<T> extends true
				? false
				: HasDistinctKeys<T> extends true
					? true
					: HasAnyTrue<NeedsMergeKey<T, MergeIssuesKeys<T>, Depth>>;

type NeedsMergeKey<T, K, Depth extends readonly unknown[]> = [K] extends [never]
	? false
	: K extends PropertyKey
		? NeedsMerge<MergeIssuesValue<T, K>, [...Depth, unknown]>
		: false;

type NextSegment<
	Items,
	Depth extends readonly unknown[],
> = Items extends readonly [infer Head, ...infer Tail]
	? PathLen<PathOf<Head>> extends Depth["length"]
		? NextSegment<Tail, Depth>
		: NextSegment<Tail, Depth> | SegmentAt<PathOf<Head>, Depth>
	: never;

type NormalizeList<T> = T extends readonly [
	infer Head,
	...infer Tail extends readonly unknown[],
]
	? [
			{
				readonly message: string;
				readonly path: NormalizePath<PathOf<Head>>;
			},
			...NormalizeList<Tail>,
		]
	: [];

type NormalizePath<P> = P extends undefined
	? undefined
	: P extends readonly []
		? undefined
		: P extends readonly [infer Head, ...infer Tail extends readonly unknown[]]
			? [NormalizeSegment<Head>] extends [never]
				? "open"
				: NormalizePath<Tail> extends infer Rest
					? Rest extends undefined
						? [NormalizeSegment<Head>]
						: Rest extends readonly PropertyKey[]
							? [NormalizeSegment<Head>, ...Rest]
							: "open"
					: "open"
			: "open";

type NormalizeSegment<Segment> = Segment extends {
	readonly key: infer Key extends PropertyKey;
}
	? Key
	: Segment extends PropertyKey
		? Segment
		: never;

type ObjectShape<Items, Depth extends readonly unknown[]> = [
	NextSegment<Items, Depth>,
] extends [never]
	? EmptyShape
	: ObjectShapeKeys<Items, Depth, NextSegment<Items, Depth>>;

type ObjectShapeKeys<
	Items,
	Depth extends readonly unknown[],
	Key,
> = string extends Key
	? {
			readonly [key: string]:
				| undefined
				| UnflattenNodes<
						FilterSegment<Items, Depth, string>,
						[...Depth, unknown]
				  >;
		} & {
			readonly [P in LiteralKeys<Key> & PropertyKey]?: UnflattenNodes<
				FilterSegment<Items, Depth, P>,
				[...Depth, unknown]
			>;
		}
	: number extends Key
		? {
				readonly [key: number]:
					| undefined
					| UnflattenNodes<
							FilterSegment<Items, Depth, number>,
							[...Depth, unknown]
					  >;
			} & {
				readonly [P in LiteralKeys<Key> & PropertyKey]?: UnflattenNodes<
					FilterSegment<Items, Depth, P>,
					[...Depth, unknown]
				>;
			}
		: {
				readonly [P in Key & PropertyKey]?: UnflattenNodes<
					FilterSegment<Items, Depth, P>,
					[...Depth, unknown]
				>;
			};

type PathIssue = {
	readonly message: string;
	readonly path: "open" | readonly PropertyKey[] | undefined;
};

type PathLen<P> = P extends undefined
	? 0
	: P extends readonly unknown[]
		? number extends P["length"]
			? "open"
			: P["length"]
		: "open";

type PathOf<T> = "path" extends keyof T ? DefinedPath<T["path"]> : undefined;

type SameSegment<Left, Right> = [Left] extends [Right]
	? [Right] extends [Left]
		? true
		: false
	: false;

type SegmentAt<
	P,
	Depth extends readonly unknown[],
> = P extends readonly unknown[]
	? Depth["length"] extends keyof P
		? P[Depth["length"]]
		: never
	: never;

/**
 * Restores a tree from flattened paths.
 * Two or more messages at this depth are a union tuple: the first message is
 * the tuple's own, and each later message starts a member. Longer paths belong
 * to the preceding message. A single message is an object keyed by the next
 * path segment.
 */
type SplitIssues<
	Items,
	Depth extends readonly unknown[],
	Groups extends readonly IssueGroup[] = [],
	Leading extends readonly PathIssue[] = [],
> = Items extends readonly [
	infer Head extends PathIssue,
	...infer Tail extends readonly PathIssue[],
]
	? PathLen<PathOf<Head>> extends Depth["length"]
		? SplitIssues<Tail, Depth, [...Groups, { readonly children: [] }], Leading>
		: Groups extends readonly [
					...infer Init extends readonly IssueGroup[],
					infer Last extends IssueGroup,
			  ]
			? SplitIssues<
					Tail,
					Depth,
					[...Init, { readonly children: [...Last["children"], Head] }],
					Leading
				>
			: SplitIssues<Tail, Depth, Groups, [...Leading, Head]>
	: { readonly groups: Groups; readonly leading: Leading };

type UnflattenIssueList<T> = [T] extends [never]
	? UnflattenedIssues
	: [T] extends [readonly unknown[]]
		? [number] extends [T["length"]]
			? UnflattenedIssues
			: [IsUnion<T>] extends [true]
				? MergeIssuesOf<UnflattenNodes<NormalizeList<T>>, true>
				: UnflattenNodes<NormalizeList<T>>
		: UnflattenedIssues;

type UnflattenNodes<
	Items,
	Depth extends readonly unknown[] = [],
> = Items extends unknown ? UnflattenNodesOne<Items, Depth> : never;

type UnflattenNodesOne<
	Items,
	Depth extends readonly unknown[],
> = Depth["length"] extends 32
	? UnflattenedIssues
	: HasOpen<Items> extends true
		? UnflattenedIssues
		: FormattedNode<UnflattenShape<Items, Depth>>;

type UnflattenShape<Items, Depth extends readonly unknown[]> =
	HasMultipleMessages<Items, Depth> extends true
		? SplitIssues<Items, Depth> extends infer Split
			? Split extends {
					readonly groups: readonly [
						{ readonly children: infer HeadChildren },
						...infer Rest,
					];
					readonly leading: infer Leading;
				}
				? WithExtraShape<
						MapMembers<Rest, Depth>,
						UnflattenShape<
							[
								...(Leading extends readonly PathIssue[] ? Leading : []),
								...(HeadChildren extends readonly PathIssue[]
									? HeadChildren
									: []),
							],
							Depth
						>
					>
				: EmptyShape
			: EmptyShape
		: ObjectShape<Items, Depth>;

type WideFlattenedIssues = ReadonlyArray<{
	readonly message: string;
	readonly path?: ReadonlyArray<{ readonly key: PropertyKey } | PropertyKey>;
}>;

type WithExtraShape<T, Extra> = [keyof Extra] extends [never] ? T : T & Extra;
