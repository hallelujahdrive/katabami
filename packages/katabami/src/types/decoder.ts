import type { TypeKeys } from "./format";
import type { Awaitable, Resolved, UnionToTuple } from "./helpers";
import type {
	_Issues,
	AsIssues,
	CodecIssue,
	FlattenedIssues,
	Issue,
	Issues,
	MergeIssues,
	UnflattenedIssuesFromFlattened,
	UnflattenedIssuesOf,
} from "./issue";
import type { CodecSchema } from "./schema";
import type { StandardSchemaV1 } from "./standardSchema";

/**
 * The issues type of an array decoder.
 */
export type ArrayDecodeIssues<
	T extends Decoder<unknown>,
	I extends Issue = Issue,
> =
	T extends Decoder<unknown, unknown, infer A>
		? _Issues<{ readonly [key: number]: AsIssues<A> } | undefined, I>
		: never;

/**
 * The response type of an array decoder.
 */
export type ArrayDecodeResponse<T extends Decoder<unknown>> =
	T extends Decoder<any, infer A, any, any>
		? [A] extends [Resolved<A>]
			? A[]
			: Promise<Resolved<A>[]>
		: never;

/**
 * The decoder produced by nested field access.
 */
export type AtDecoder<
	U extends Decoder<unknown, unknown, CodecIssue, boolean>,
	K extends readonly string[],
> = number extends K["length"]
	? AtFieldDecoder<U, string>
	: K extends readonly [
				infer Head extends string,
				...infer Tail extends readonly string[],
		  ]
		? AtFieldDecoder<AtDecoder<U, Tail>, Head>
		: U;

/**
 * The catch function for a decoder.
 */
export type CatchFunction<T, I extends CodecIssue, J extends CodecIssue> = (
	issues: AsIssues<I>,
) => Result<T, AsIssues<J>>;

/**
 * The interface for a failed codec result.
 */
export interface CodecErrorInterface<T extends Issues> extends Error {
	issues: T;
}

/**
 * A decoder or encoder whose issue tree can be restored.
 */
export type CodecWithIssues =
	| { encodeValue: (value: never) => DecodeResult<unknown, Issues> }
	| Decoder<unknown, unknown, CodecIssue, boolean>;

/**
 * Decoder interface.
 *
 * `In` is the Standard Schema input. `map` and `andThen` keep it and replace
 * the output. `Out` is the decoded value.
 * `_AcceptsUndefined` is set by `optional`. It is unused in the instance so it
 * does not change assignability. Object inputs read it to omit that key.
 * `undefined extends T` does not reduce for a generic `T` and would drop the key.
 * Standard Schema output is {@link Resolved} of `Out`, because
 * `~standard.validate` unwraps async results.
 */
export interface Decoder<
	In,
	Out = In,
	I extends CodecIssue = IssuesFor<Out>,
	SchemaAsync extends boolean = false,
	_AcceptsUndefined extends boolean = false,
> extends StandardSchemaV1<In, Resolved<Out>> {
	/**
	 * Applies another decoder to the decoded value (sync nextFunc).
	 *
	 * @template U The input of the next decoder.
	 * @template V The output of the next decoder.
	 * @template {CodecIssue} J The issue of the other decoder.
	 * @param {(value: Out | Resolved<Out>) => Decoder<U, V, J>} nextFunc The function to apply the next decoder to the decoded value.
	 * @returns {Decoder<In, V, MergeIssues<AsIssues<I>, AsIssues<J>>, SchemaAsync>} A new decoder that applies the other decoder to the decoded value.
	 */
	andThen<U = In, V = U, J extends CodecIssue = Issues>(
		nextFunc: (value: Resolved<Out>) => Decoder<U, V, J>,
	): Decoder<In, V, MergeIssues<AsIssues<I>, AsIssues<J>>, SchemaAsync>;

	/**
	 * Applies another decoder to the decoded value (async nextFunc).
	 *
	 * @template U The input of the next decoder.
	 * @template V The output of the next decoder.
	 * @template {CodecIssue} J The issue of the other decoder.
	 * @param {(value: Out | Resolved<Out>) => Promise<Decoder<U, V, J>>} nextFunc The function to apply the next decoder to the decoded value.
	 * @returns {Decoder<In, Promise<Resolved<V>>, MergeIssues<AsIssues<I>, AsIssues<J>>, SchemaAsync>} A new decoder that applies the other decoder to the decoded value.
	 */
	andThen<U = In, V = U, J extends CodecIssue = Issues>(
		nextFunc: (value: Resolved<Out>) => Promise<Decoder<U, V, J>>,
	): Decoder<
		In,
		Promise<Resolved<V>>,
		MergeIssues<AsIssues<I>, AsIssues<J>>,
		SchemaAsync
	>;

	/**
	 * Catches and transforms issues during decoding.
	 *
	 * @template J - The issue to transform into.
	 * @param {CatchFunction<Out, I, J>} catchFunc - The function to handle and transform issues.
	 * @returns {Decoder<In, Out, J, SchemaAsync>} A new decoder with transformed issues.
	 */
	catch<J extends CodecIssue>(
		catchFunc: CatchFunction<Out, I, J>,
	): Decoder<In, Out, J, SchemaAsync>;

	/**
	 * Decode a string as Out.
	 * When Out is Promise, returns Promise; otherwise returns Result.
	 *
	 * @param {string} value The string to decode as Out.
	 * @returns {DecodeResult<Out, MergeIssues<AsIssues<I>, Issues<Issue<"parseJson", never>>>>} The decoded value or an error with issues.
	 */
	decodeString(
		value: string,
	): DecodeResult<
		Out,
		MergeIssues<AsIssues<I>, Issues<Issue<"parseJson", never>>>
	>;

	/**
	 * Decode a value as Out.
	 * When Out is Promise, returns Promise<Result<Resolved<Out>, Issues<I>>>; otherwise returns Result<Out, Issues<I>>.
	 *
	 * @param {unknown} value The value to decode as Out.
	 * @returns {DecodeResult<Out, AsIssues<I>>} The decoded value or an error with issues.
	 */
	decodeValue(value: unknown): DecodeResult<Out, AsIssues<I>>;

	/**
	 * Returns the minimal schema describing the values this decoder accepts.
	 * When schema resolution is async, returns Promise; otherwise returns CodecSchema.
	 */
	getInputSchema(): SchemaResult<SchemaAsync>;

	/**
	 * Returns the schema of values this decoder produces.
	 * For most decoders this matches {@link getInputSchema}.
	 * `field`, `index`, and `at` return the inner decoder's output schema.
	 * Throws when `map` or `andThen` has made the output schema inaccessible.
	 * When schema resolution is async, returns Promise; otherwise returns CodecSchema.
	 */
	getOutputSchema(): SchemaResult<SchemaAsync>;

	/**
	 * Apply a mapping function to the decoded value.
	 *
	 * @template U The type of the mapped value.
	 * @param {(value: Resolved<Out>) => U} mapFunc The mapping function.
	 * @returns {Decoder<In, U, I, SchemaAsync>} A new decoder that applies the mapping function to the decoded value.
	 */
	map<U>(mapFunc: (value: Resolved<Out>) => U): Decoder<In, U, I, SchemaAsync>;

	/**
	 * Apply a mapping function to the decoded value.
	 *
	 * @template U The type of the mapped value.
	 * @param {(value: Resolved<Out>) => Promise<U>} mapFunc The mapping function.
	 * @returns {Decoder<In, Promise<U>, I, SchemaAsync>} A new decoder that applies the mapping function to the decoded value.
	 */
	map<U>(
		mapFunc: (value: Resolved<Out>) => Promise<U>,
	): Decoder<In, Promise<U>, I, SchemaAsync>;
}

/**
 * The result type of a decode function.
 */
export type DecodeResult<T, I> = [T] extends [never]
	? Result<never, I>
	: T extends Promise<unknown>
		? Promise<Result<Resolved<T>, I>>
		: Result<T, I>;

/**
 * The input type of a decoder.
 */
export type DecoderInput<D> =
	D extends Decoder<infer In, any, any, any> ? In : never;

/**
 * Restores a {@link Result} from {@link SerializedResult}.
 * Pass `typeof decoder` or `typeof encoder` when the flattened list has lost
 * its source brand (e.g. after `JSON.parse`).
 */
export type DeserializedResult<
	S,
	D extends CodecWithIssues = never,
> = S extends { ok: true; value: infer T }
	? Ok<T>
	: S extends { issues: infer F; ok: false }
		? Err<
				[D] extends [never]
					? UnflattenedIssuesFromFlattened<F>
					: UnflattenedIssuesFromCodec<D>
			>
		: never;

/**
 * Err type
 */
export type Err<I = Issues> = {
	issues: I;
	ok: false;
	value?: never;
};

/**
 * The issues type of a field decoder.
 */
export type FieldDecodeIssues<
	T extends Decoder<unknown>,
	I extends Issue,
	K extends string,
> = _Issues<
	{
		readonly [key in K]?: T extends Decoder<unknown, unknown, infer A>
			? AsIssues<A>
			: never;
	},
	I
>;

/**
 * The response type of a field decoder.
 */
export type FieldDecodeResponse<T extends Decoder<unknown>> =
	T extends Decoder<any, infer A, any, any> ? A : never;

/**
 * The issues type of an index decoder.
 */
export type IndexDecodeIssues<
	T extends Decoder<unknown>,
	I extends Issue,
	N extends number = number,
> = _Issues<
	{
		readonly [K in N]?: T extends Decoder<unknown, unknown, infer A>
			? AsIssues<A>
			: never;
	},
	I
>;

/**
 * The issues type of an index decoder.
 */
export type IndexDecodeResponse<T extends Decoder<unknown>> =
	T extends Decoder<any, infer A, any, any> ? A : never;

/**
 * The inferred output of a decoder or encoder.
 * Decoder output is the decoded value. Encoder output is the encoded value.
 */
export type Infer<
	T extends
		| { encodeValue: (value: never) => unknown }
		| Decoder<unknown, unknown, CodecIssue, boolean>,
> = T extends { encodeValue: (value: never) => infer R }
	? InferEncoded<R>
	: T extends Decoder<any, infer A, CodecIssue, boolean>
		? A
		: never;

/**
 * Issue tree for a `Decoder<T>` or `Encoder<T>` annotation.
 *
 * Decoder defaults its issue argument to `IssuesFor<Out>`. Encoder defaults
 * its issue argument to `IssuesFor<In>`, because encoder issues follow the
 * input. The tree stays a {@link Issues} tree, so any codec of `T` is still
 * assignable, and object or array fields of `T` stay readable (`issues.x`,
 * including through `lazy`).
 */
export type IssuesFor<T> = Issues & ValueIssuePaths<T>;

/**
 * The issues type of a decoder.
 */
export type IssuesFromDecoder<
	D extends Decoder<unknown, unknown, CodecIssue, boolean>,
> = D extends Decoder<unknown, unknown, infer I, boolean> ? AsIssues<I> : never;

/**
 * The type of a map decode function.
 */
export type MapDecodeFunction<T, U extends Array<Decoder<unknown>>> = (
	...args: MapDecodeFunctionParams<U>
) => T;

/**
 * The parameters type of a map decode function.
 */
export type MapDecodeFunctionParams<T extends Array<Decoder<unknown>>> =
	T extends [Decoder<any, infer A, any, any>, ...infer B]
		? B extends Array<Decoder<unknown>>
			? [Resolved<A>, ...MapDecodeFunctionParams<B>]
			: [Resolved<A>]
		: [];

/**
 * The issues type of a map decoder.
 */
export type MapDecodeIssues<T extends Array<Decoder<unknown>>> = T extends [
	Decoder<unknown, unknown, infer A>,
	...infer B,
]
	? B extends Array<Decoder<unknown>>
		? AsIssues<A> | MapDecodeIssues<B>
		: AsIssues<A>
	: never;

/**
 * The response type of a map decoder.
 */
export type MapDecodeResponse<
	T extends MapDecodeFunction<unknown, Array<Decoder<unknown>>>,
> =
	T extends MapDecodeFunction<unknown, infer B>
		? TupleHasPromise<B> extends true
			? Promise<ReturnType<T>>
			: ReturnType<T>
		: never;

/**
 * The response type of a nullable decoder.
 */
export type NullableDecodeResponse<T> =
	T extends Promise<unknown> ? Promise<null | Resolved<T>> : null | T;

/**
 * Object input. Keys of a decoder marked as accepting `undefined` may be omitted.
 * The flag is a concrete boolean. `undefined extends T` stays open for a
 * generic `T` and would drop the key from this mapped type.
 */
export type ObjectDecodeInput<T extends Record<string, Decoder<unknown>>> = {
	[
		K in keyof T as [DecoderAcceptsUndefined<T[K]>] extends [true] ? never : K
	]: DecoderInput<T[K]>;
} & {
	[
		K in keyof T as [DecoderAcceptsUndefined<T[K]>] extends [true] ? K : never
	]?: Exclude<DecoderInput<T[K]>, undefined>;
} extends infer U
	? { [K in keyof U]: U[K] }
	: never;

/**
 * The issues type of an object decoder.
 */
export type ObjectDecodeIssues<
	T extends Record<string, Decoder<unknown>>,
	I extends Issue,
> = _Issues<
	{
		readonly [key in keyof T]?: T[key] extends Decoder<
			unknown,
			unknown,
			infer A
		>
			? AsIssues<A>
			: never;
	},
	I
>;

export type ObjectDecoder<U extends Record<string, Decoder<unknown>>> = Decoder<
	ObjectDecodeInput<U>,
	ObjectDecodeResponse<U>,
	ObjectDecodeIssues<U, ObjectContainerIssues>,
	RecordSchemaHasPromise<U> extends true ? true : false
>;

/**
 * The response type of an object decoder.
 */
export type ObjectDecodeResponse<T extends Record<string, Decoder<unknown>>> =
	RecordHasPromise<T> extends true
		? Promise<{
				[key in keyof T]: T[key] extends Decoder<any, infer A, any, any>
					? Resolved<A>
					: never;
			}>
		: {
				[key in keyof T]: T[key] extends Decoder<any, infer A, any, any>
					? A
					: never;
			};

/**
 * The decoders type of an object.
 */
export type ObjectDecoders<T extends Record<string, unknown>> = {
	[key in keyof T]-?: Decoder<any, T[key], CodecIssue, boolean>;
};

/**
 * Ok type
 */
export type Ok<T> = { issues?: never; ok: true; value: T };

/**
 * The response type of a oneOrMore decoder.
 */
export type OneOrMoreDecodeResponse<T extends Decoder<unknown>> =
	T extends Decoder<any, infer A, any, any>
		? [A] extends [Resolved<A>]
			? [A, ...A[]]
			: Promise<[Resolved<A>, ...Resolved<A>[]]>
		: never;

/**
 * The response type of an optional decoder.
 */
export type OptionalDecodeResponse<T> =
	T extends Promise<unknown> ? Promise<Resolved<T> | undefined> : T | undefined;

/**
 * The input type of a record decoder.
 * Keys are the key decoder's input. Values match {@link RecordDecodeResponse}.
 */
export type RecordDecodeInput<
	K extends Decoder<unknown, Awaitable<PropertyKey>>,
	V extends Decoder<unknown>,
> =
	K extends Decoder<infer Key, any, any, any>
		? V extends Decoder<any, infer Value, any, any>
			? [Key] extends [Resolved<Key>]
				? [Value] extends [Resolved<Value>]
					? Record<RecordKeyOf<Key>, Value>
					: Promise<Record<RecordKeyOf<Key>, Resolved<Value>>>
				: Promise<Record<RecordKeyOf<Resolved<Key>>, Resolved<Value>>>
			: never
		: never;

/**
 * The issues type of a record decoder.
 */
export type RecordDecodeIssues<
	K extends Decoder<unknown, Awaitable<PropertyKey>>,
	V extends Decoder<unknown>,
	I extends Issue = Issue,
> =
	K extends Decoder<any, infer Key, any, any>
		? [Key] extends [Awaitable<PropertyKey>]
			? V extends Decoder<unknown, unknown, infer ValueIssues>
				? _Issues<
						| {
								readonly [key in Resolved<Key>]: AsIssues<ValueIssues>;
						  }
						| undefined,
						I
					>
				: never
			: never
		: never;

/**
 * The response type of a record decoder.
 * Keys are the key decoder's output.
 */
export type RecordDecodeResponse<
	K extends Decoder<unknown, Awaitable<PropertyKey>>,
	V extends Decoder<unknown>,
> =
	K extends Decoder<any, infer Key, any, any>
		? V extends Decoder<any, infer Value, any, any>
			? [Key] extends [Resolved<Key>]
				? [Value] extends [Resolved<Value>]
					? Record<RecordKeyOf<Key>, Value>
					: Promise<Record<RecordKeyOf<Key>, Resolved<Value>>>
				: Promise<Record<RecordKeyOf<Resolved<Key>>, Resolved<Value>>>
			: never
		: never;

export type RecordSchemaHasPromise<T extends Record<string, unknown>> =
	T extends {
		[key in keyof T]: T[key] extends Decoder<unknown, unknown, infer I, infer _>
			? Decoder<unknown, unknown, I, false>
			: never;
	}
		? false
		: true;

/**
 * Result type
 */
export type Result<T, I = Issues> = Err<I> | Ok<T>;

/**
 * Whether a decoder resolves its schema asynchronously.
 */
export type SchemaAsyncOf<
	D extends Decoder<unknown, unknown, CodecIssue, boolean>,
> =
	D extends Decoder<unknown, unknown, CodecIssue, infer SchemaAsync>
		? SchemaAsync
		: false;

/**
 * The result type of {@link Decoder.getInputSchema} and {@link Decoder.getOutputSchema}.
 */
export type SchemaResult<SchemaAsync extends boolean = false> =
	SchemaAsync extends true ? Promise<CodecSchema> : CodecSchema;

/**
 * JSON-safe {@link Result}. Failed issues are a flattened Standard Schema list.
 */
export type SerializedResult<T, I extends Issues = Issues> =
	| { issues: FlattenedIssues<I>; ok: false; value?: never }
	| { issues?: never; ok: true; value: T };

/**
 * The issues type of a tuple decoder.
 */
export type TupleDecodeIssues<
	T extends Array<Decoder<unknown>>,
	I extends Issue,
> = _Issues<TupleDecodeIssueHelper<T, []>, I>;

/**
 * The response type of a tuple decoder.
 */
export type TupleDecodeResponse<T extends Array<Decoder<unknown>>> =
	TupleHasPromise<T> extends true
		? Promise<TupleDecodeResponseResolvedHelper<T>>
		: TupleDecodeResponseHelper<T>;

/**
 * The type of a tuple decoder.
 */
export type TupleDecoders<T extends unknown[]> = T extends [infer A, ...infer B]
	? B extends unknown[]
		? [Decoder<any, A, CodecIssue, boolean>, ...TupleDecoders<B>]
		: [Decoder<any, A, CodecIssue, boolean>]
	: [];

export type TupleSchemaHasPromise<T extends Array<Decoder<unknown>>> =
	T extends {
		[key in keyof T]: T[key] extends Decoder<unknown, unknown, infer I, infer _>
			? Decoder<unknown, unknown, I, false>
			: never;
	}
		? false
		: true;

/**
 * Restores typed issue paths from a decoder or encoder.
 *
 * Prefer {@link unflattenIssues} without a generic when the input comes from
 * {@link flattenIssues}; pass `typeof decoder` or `typeof encoder` only for
 * untyped arrays.
 *
 * @example
 * ```ts
 * type Paths = UnflattenedIssuesFromCodec<typeof decoder>;
 * // object({ foo: object({ bar: string() }) }) → `{ foo?: { bar?: ... } }`
 * ```
 */
export type UnflattenedIssuesFromCodec<D extends CodecWithIssues> =
	D extends Decoder<unknown, unknown, infer I, boolean>
		? UnflattenedIssuesOf<AsIssues<I>>
		: D extends {
					encodeValue: (value: never) => DecodeResult<unknown, infer I>;
			  }
			? UnflattenedIssuesOf<I>
			: never;

/**
 * The issues type of a union decoder.
 */
export type UnionDecodeIssues<T, I extends Issue> = _Issues<
	UnionDecodeIssuesHelper<T>,
	I
>;

/**
 * The response type of a union decoder.
 */
export type UnionDecodeResponse<T> =
	UnionHasPromise<T> extends true
		? Promise<UnionDecodeResponseResolvedHelper<T>>
		: UnionDecodeResponseHelper<T>;

/**
 * The type of a union decoder in canonical order.
 */
export type UnionDecoders<T> = _UnionDecoders<UnionToTuple<T>>;

/**
 * Maps a tuple of value types to a tuple of decoders.
 */
type _UnionDecoders<T extends unknown[]> = T extends [infer A, ...infer B]
	? B extends unknown[]
		? [Decoder<any, A, CodecIssue, boolean>, ..._UnionDecoders<B>]
		: [Decoder<any, A, CodecIssue, boolean>]
	: [];

/**
 * A field decoder wrapping another decoder.
 */
type AtFieldDecoder<
	U extends Decoder<unknown, unknown, CodecIssue, boolean>,
	K extends string,
> = Decoder<
	FieldDecodeResponse<U>,
	FieldDecodeResponse<U>,
	FieldDecodeIssues<
		U,
		| Issue<"field", "issue.invalidObjectField", { key: K }>
		| Issue<
				"field",
				"issue.unexpectedType",
				{ expected: "type.object"; received: TypeKeys }
		  >,
		K
	>,
	SchemaAsyncOf<U>
>;

type DecoderAcceptsUndefined<D> =
	D extends Decoder<any, any, any, any, infer Flag>
		? [Flag] extends [true]
			? true
			: false
		: false;

/**
 * Reads an encoder output back out of {@link DecodeResult}.
 * Promise outputs stay promises, matching {@link Infer} on decoders.
 */
type InferEncoded<T> =
	T extends Promise<infer R>
		? Promise<InferEncodedValue<R>>
		: InferEncodedValue<T>;
type InferEncodedValue<T> = T extends { ok: true; value: infer V } ? V : never;

type ObjectContainerIssues =
	| Issue<"object", "issue.invalidObject", undefined>
	| Issue<
			"object",
			"issue.unexpectedType",
			{ expected: "type.object"; received: TypeKeys }
	  >;

/**
 * The helper type to check if a record has a promise.
 */
type RecordHasPromise<T extends Record<string, unknown>> = T extends {
	[key in keyof T]: T[key] extends Decoder<any, infer A, infer B, any>
		? Decoder<any, Resolved<A>, B, any>
		: never;
}
	? false
	: true;

/**
 * Constrains a decoded record key to a valid object key type.
 */
type RecordKeyOf<K> = [K] extends [PropertyKey] ? K : string;

/**
 * The helper type for the issues type of a tuple decoder.
 */
type TupleDecodeIssueHelper<
	T extends Array<Decoder<unknown>>,
	Counter extends unknown[],
> = T extends [Decoder<unknown, unknown, infer A>, ...infer B]
	? B extends Array<Decoder<unknown>>
		? {
				readonly [key in Counter["length"]]?: AsIssues<A>;
			} & TupleDecodeIssueHelper<B, [unknown, ...Counter]>
		: { readonly [key in Counter["length"]]?: AsIssues<A> }
	: Record<never, never>;

/**
 * The response type of a tuple decoder.
 */
type TupleDecodeResponseHelper<T extends Array<Decoder<unknown>>> = T extends [
	Decoder<any, infer A, any, any>,
	...infer B,
]
	? B extends Array<Decoder<unknown>>
		? [A, ...TupleDecodeResponseHelper<B>]
		: [A]
	: [];

/**
 * The response type of a tuple decoder.
 */
type TupleDecodeResponseResolvedHelper<T extends Array<Decoder<unknown>>> =
	T extends [Decoder<any, infer A, any, any>, ...infer B]
		? B extends Array<Decoder<unknown>>
			? [Resolved<A>, ...TupleDecodeResponseResolvedHelper<B>]
			: [Resolved<A>]
		: [];

/**
 * The helper type to check if a tuple has a promise.
 */
type TupleHasPromise<T extends Array<Decoder<unknown>>> = T extends [
	Decoder<any, infer A, any, any>,
	...infer B,
]
	? A extends Promise<unknown>
		? true
		: B extends Array<Decoder<unknown>>
			? TupleHasPromise<B>
			: false
	: false;

/**
 * The helper type to flatten nested union issues.
 */
type UnionDecodeIssueExpanded<T extends Issues> =
	T extends UnionDecodeIssues<infer D, Issue<"union", infer _>>
		? UnionDecodeIssuesFlattenTuple<UnionDecodeIssuesHelper<D>>
		: [T];

/**
 * The helper type to flatten a tuple of issues.
 */
type UnionDecodeIssuesFlattenTuple<T extends readonly unknown[]> =
	T extends readonly [infer A, ...infer B]
		? A extends Issues
			? [
					...UnionDecodeIssueExpanded<A>,
					...UnionDecodeIssuesFlattenTuple<
						B extends readonly unknown[] ? B : readonly []
					>,
				]
			: UnionDecodeIssuesFlattenTuple<
					B extends readonly unknown[] ? B : readonly []
				>
		: [];

/**
 * The helper type for the issues type of a union decoder.
 */
type UnionDecodeIssuesHelper<T> = T extends [
	Decoder<unknown, unknown, infer A>,
	...infer B,
]
	? B extends Array<Decoder<unknown>>
		? [...UnionDecodeIssueExpanded<AsIssues<A>>, ...UnionDecodeIssuesHelper<B>]
		: UnionDecodeIssueExpanded<AsIssues<A>>
	: [];

/**
 * The response type of a union decoder.
 */
type UnionDecodeResponseHelper<T> = T extends [
	Decoder<any, infer A, any, any>,
	...infer B,
]
	? B extends Array<Decoder<unknown>>
		? A | UnionDecodeResponseHelper<B>
		: A
	: never;

/**
 * The helper type to check if a union has a promise.
 */
type UnionDecodeResponseResolvedHelper<T> = T extends [
	Decoder<any, infer A, any, any>,
	...infer B,
]
	? B extends Array<Decoder<unknown>>
		? Resolved<A> | UnionDecodeResponseResolvedHelper<B>
		: Resolved<A>
	: never;

/**
 * The helper type to check if a union has a promise.
 */
type UnionHasPromise<T> = T extends [
	Decoder<any, infer A, any, any>,
	...infer B,
]
	? A extends Promise<unknown>
		? true
		: UnionHasPromise<B>
	: false;

/**
 * Keys of `T` as an issues tree.
 * `unknown` drops out of {@link IssuesFor}'s intersection.
 * A finite tuple keeps literal indexes (`issues[0]`, `issues[1]`). An open
 * array keeps a numeric index. Tuple issues are a labeled object of those
 * indexes, which an index signature does not accept.
 */
type ValueIssuePaths<T> = [unknown] extends [T]
	? unknown
	: 0 extends 1 & T
		? unknown
		: ValueIssuePathsDefined<Exclude<T, null | undefined>>;

type ValueIssuePathsDefined<T> = [T] extends [never]
	? unknown
	: [T] extends [bigint | boolean | null | number | string | symbol]
		? unknown
		: [T] extends [readonly unknown[]]
			? number extends T["length"]
				? { readonly [key: number]: IssuesFor<T[number]> | undefined }
				: {
						readonly [K in Exclude<keyof T, keyof unknown[]>]?: IssuesFor<T[K]>;
					}
			: [T] extends [object]
				? { readonly [K in keyof T]?: IssuesFor<T[K]> }
				: unknown;
