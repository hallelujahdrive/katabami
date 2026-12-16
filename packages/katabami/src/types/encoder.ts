import type {
	CatchFunction,
	DecodeResult,
	IssuesFor,
	SchemaResult,
} from "./decoder";
import type { TypeKeys } from "./format";
import type { Awaitable, Resolved } from "./helpers";
import type {
	_Issues,
	AsIssues,
	CodecIssue,
	Issue,
	Issues,
	MergeIssues,
} from "./issue";
import type { StandardSchemaV1 } from "./standardSchema";

/**
 * Issues for an array encoder.
 */
export type ArrayEncodeIssues<
	E extends Encoder<unknown, unknown, CodecIssue, boolean>,
	I extends Issue = Issue,
> =
	E extends Encoder<unknown, unknown, infer A, boolean>
		? _Issues<{ readonly [key: number]: AsIssues<A> } | undefined, I>
		: never;

/**
 * The response type of an array encoder.
 */
export type ArrayEncodeResponse<
	E extends Encoder<unknown, unknown, CodecIssue, boolean>,
> =
	E extends Encoder<unknown, infer A, CodecIssue, boolean>
		? [A] extends [Resolved<A>]
			? A[]
			: Promise<Resolved<A>[]>
		: never;

/**
 * Encoder interface.
 *
 * `In` is the value the caller already has. `Out` is the encoded value.
 * `SchemaAsync` is whether schema getters return a Promise.
 * `_AcceptsUndefined` is set by `optional`. It is unused in the instance so it
 * does not change assignability. Object inputs read it to omit that key.
 * `undefined extends T` does not reduce for a generic `T` and would drop the key.
 * Standard Schema output is {@link Resolved} of `Out`, because
 * `~standard.validate` unwraps async results.
 */
export interface Encoder<
	In,
	Out = In,
	I extends CodecIssue = IssuesFor<In>,
	SchemaAsync extends boolean = false,
	_AcceptsUndefined extends boolean = false,
> extends StandardSchemaV1<In, Resolved<Out>> {
	/**
	 * Applies another encoder chosen from the encoded value.
	 * The next encoder reads the original input.
	 *
	 * @template U The input of the next encoder.
	 * @template V The output of the next encoder.
	 * @template {CodecIssue} J The issue of the other encoder.
	 * @param {(value: Resolved<Out>) => Encoder<U, V, J>} nextFunc The function that chooses the next encoder.
	 * @returns {Encoder<In, V, MergeIssues<AsIssues<I>, AsIssues<J>>, SchemaAsync>} An encoder that keeps this input and uses the next encoder's output.
	 */
	andThen<U = In, V = U, J extends CodecIssue = Issues>(
		nextFunc: (value: Resolved<Out>) => Encoder<U, V, J>,
	): Encoder<In, V, MergeIssues<AsIssues<I>, AsIssues<J>>, SchemaAsync>;

	/**
	 * Applies another encoder chosen from the encoded value (async nextFunc).
	 *
	 * @template U The input of the next encoder.
	 * @template V The output of the next encoder.
	 * @template {CodecIssue} J The issue of the other encoder.
	 * @param {(value: Resolved<Out>) => Promise<Encoder<U, V, J>>} nextFunc The function that chooses the next encoder.
	 * @returns {Encoder<In, Promise<Resolved<V>>, MergeIssues<AsIssues<I>, AsIssues<J>>, SchemaAsync>} An encoder that keeps this input and uses the next encoder's output.
	 */
	andThen<U = In, V = U, J extends CodecIssue = Issues>(
		nextFunc: (value: Resolved<Out>) => Promise<Encoder<U, V, J>>,
	): Encoder<
		In,
		Promise<Resolved<V>>,
		MergeIssues<AsIssues<I>, AsIssues<J>>,
		SchemaAsync
	>;

	/**
	 * Catches and transforms issues during encoding.
	 */
	catch<J extends CodecIssue>(
		catchFunc: CatchFunction<Out, I, J>,
	): Encoder<In, Out, J, SchemaAsync>;

	/**
	 * Encode a value, then serialize it as JSON text.
	 */
	encodeString(
		value: In,
	): EncodeResult<
		string,
		MergeIssues<AsIssues<I>, Issues<Issue<"serializeJson", never>>>
	>;

	/**
	 * Encode a typed value.
	 * When Out is Promise, returns Promise; otherwise returns Result.
	 */
	encodeValue(value: In): EncodeResult<Out, AsIssues<I>>;

	/**
	 * Returns the minimal schema describing the values this encoder accepts.
	 */
	getInputSchema(): SchemaResult<SchemaAsync>;

	/**
	 * Returns the schema of values this encoder produces.
	 * For most encoders this matches {@link getInputSchema}.
	 * `field`, `index`, and `at` return the inner encoder's output schema.
	 * Throws when `map` or `andThen` has made the output schema inaccessible.
	 * When schema resolution is async, returns Promise; otherwise returns CodecSchema.
	 */
	getOutputSchema(): SchemaResult<SchemaAsync>;

	/**
	 * Apply a mapping function to the encoded value.
	 */
	map<U>(mapFunc: (value: Resolved<Out>) => U): Encoder<In, U, I, SchemaAsync>;

	/**
	 * Apply an async mapping function to the encoded value.
	 */
	map<U>(
		mapFunc: (value: Resolved<Out>) => Promise<U>,
	): Encoder<In, Promise<U>, I, SchemaAsync>;
}

/**
 * Requires `E` to accept `Value`. A mismatch resolves to an encoder of `Value`,
 * so the call site reports the value type it actually has.
 */
export type EncoderAccepting<E, Value> = [Value] extends [EncoderInput<E>]
	? E
	: Encoder<Value>;

/**
 * The result type of an encode function. Same shape as a decode result.
 */
export type EncodeResult<T, I> = DecodeResult<T, I>;

/**
 * Skips the input check when the caller did not specify an input type.
 */
export type EncoderForValue<In, Value, E> = [unknown] extends [In]
	? E
	: EncoderAccepting<E, Value>;

/**
 * The input type of an encoder.
 */
export type EncoderInput<E> =
	E extends Encoder<infer In, unknown, CodecIssue, boolean> ? In : never;

/**
 * The issues type of an encoder.
 */
export type EncoderIssues<E> =
	E extends Encoder<unknown, unknown, infer I, boolean> ? AsIssues<I> : never;

/**
 * The output type of an encoder.
 */
export type EncoderOutput<E> =
	E extends Encoder<unknown, infer Out, CodecIssue, boolean> ? Out : never;

/**
 * Issues produced when a field encoder has no inner encoder.
 */
export type FieldContainerIssues<K extends string> = _Issues<
	Record<K, never>,
	Issue<
		"field",
		"issue.unexpectedType",
		{ expected: "type.object"; received: TypeKeys }
	>
>;

/**
 * Issues for a field encoder that validates with an inner encoder.
 */
export type FieldEncodeIssues<
	E extends Encoder<unknown, unknown, CodecIssue, boolean>,
	K extends string,
> = _Issues<
	{ readonly [key in K]?: EncoderIssues<E> },
	| Issue<"field", "issue.invalidObjectField", { key: K }>
	| Issue<
			"field",
			"issue.unexpectedType",
			{ expected: "type.object"; received: TypeKeys }
	  >
>;

/**
 * The value of a field on an input type.
 */
export type FieldValue<T, K extends string> = K extends keyof T
	? T[K]
	: unknown;

/**
 * Issues produced when an index encoder has no inner encoder.
 */
export type IndexContainerIssues<N extends number> = _Issues<
	Record<N, never>,
	Issue<
		"index",
		"issue.unexpectedType",
		{ expected: "type.array"; received: TypeKeys }
	>
>;

/**
 * Issues for an index encoder that validates with an inner encoder.
 */
export type IndexEncodeIssues<
	E extends Encoder<unknown, unknown, CodecIssue, boolean>,
	N extends number,
> = _Issues<
	{ readonly [K in N]?: EncoderIssues<E> },
	| Issue<"index", "issue.invalidArrayIndex", { index: N }>
	| Issue<
			"index",
			"issue.unexpectedType",
			{ expected: "type.array"; received: TypeKeys }
	  >
>;

/**
 * The value of an index on an input type.
 */
export type IndexValue<T, N extends number> = N extends keyof T
	? T[N]
	: unknown;

/**
 * The input shared by every encoder in a map.
 */
export type IntersectEncoderInputs<
	T extends readonly Encoder<unknown, unknown, CodecIssue, boolean>[],
> = T extends readonly [
	Encoder<infer A, unknown, CodecIssue, boolean>,
	...infer B extends readonly Encoder<unknown, unknown, CodecIssue, boolean>[],
]
	? A & IntersectEncoderInputs<B>
	: unknown;

/**
 * Arguments passed to a map encoder's combine function.
 */
export type MapEncodeFunctionParams<
	T extends readonly Encoder<unknown, unknown, CodecIssue, boolean>[],
> = T extends readonly [
	Encoder<unknown, infer A, CodecIssue, boolean>,
	...infer B extends readonly Encoder<unknown, unknown, CodecIssue, boolean>[],
]
	? [Resolved<A>, ...MapEncodeFunctionParams<B>]
	: [];

/**
 * The issues type of a map encoder.
 */
export type MapEncodeIssues<
	T extends readonly Encoder<unknown, unknown, CodecIssue, boolean>[],
> = T extends readonly [
	Encoder<unknown, unknown, infer A, boolean>,
	...infer B extends readonly Encoder<unknown, unknown, CodecIssue, boolean>[],
]
	? B extends readonly Encoder<unknown, unknown, CodecIssue, boolean>[]
		? AsIssues<A> | MapEncodeIssues<B>
		: AsIssues<A>
	: never;

/**
 * The response type of a nullable encoder.
 */
export type NullableEncodeResponse<T> =
	T extends Promise<unknown> ? Promise<null | Resolved<T>> : null | T;

/**
 * Object input. Keys of an encoder marked as accepting `undefined` may be omitted.
 * The flag is a concrete boolean. `undefined extends T` stays open for a
 * generic `T` and would drop the key from this mapped type.
 */
export type ObjectEncodeInput<
	U extends Record<string, Encoder<unknown, unknown, CodecIssue, boolean>>,
> = {
	[
		K in keyof U as [EncoderAcceptsUndefined<U[K]>] extends [true] ? never : K
	]: EncoderInput<U[K]>;
} & {
	[
		K in keyof U as [EncoderAcceptsUndefined<U[K]>] extends [true] ? K : never
	]?: Exclude<EncoderInput<U[K]>, undefined>;
} extends infer T
	? { [K in keyof T]: T[K] }
	: never;

/**
 * Issues for an object encoder.
 */
export type ObjectEncodeIssues<
	T extends Record<string, Encoder<unknown, unknown, CodecIssue, boolean>>,
	I extends Issue,
> = _Issues<
	{
		readonly [K in keyof T]?: EncoderIssues<T[K]>;
	},
	I
>;

export type ObjectEncoder<
	U extends Record<string, Encoder<unknown, unknown, CodecIssue, boolean>>,
> = Encoder<
	ObjectEncodeInput<U>,
	ObjectEncodeResponse<U>,
	ObjectEncodeIssues<
		U,
		| Issue<"object", "issue.invalidObject", undefined>
		| Issue<
				"object",
				"issue.unexpectedType",
				{ expected: "type.object"; received: TypeKeys }
		  >
	>,
	U[keyof U] extends Encoder<unknown, unknown, CodecIssue, infer SchemaAsync>
		? true extends SchemaAsync
			? true
			: false
		: false
>;

/**
 * The response type of an object encoder.
 */
export type ObjectEncodeResponse<
	T extends Record<string, Encoder<unknown, unknown, CodecIssue, boolean>>,
> =
	ObjectEncodersHavePromise<T> extends true
		? Promise<{
				[K in keyof T]: T[K] extends Encoder<
					unknown,
					infer A,
					CodecIssue,
					boolean
				>
					? Resolved<A>
					: never;
			}>
		: {
				[K in keyof T]: T[K] extends Encoder<
					unknown,
					infer A,
					CodecIssue,
					boolean
				>
					? A
					: never;
			};

/**
 * The encoders of an object, keyed by the input field type.
 */
export type ObjectEncoders<T extends Record<string, unknown>> = {
	[K in keyof T]-?: Encoder<T[K], unknown, CodecIssue, boolean>;
};

/**
 * The response type of a oneOrMore encoder.
 */
export type OneOrMoreEncodeResponse<
	E extends Encoder<unknown, unknown, CodecIssue, boolean>,
> =
	E extends Encoder<unknown, infer A, CodecIssue, boolean>
		? [A] extends [Resolved<A>]
			? [A, ...A[]]
			: Promise<[Resolved<A>, ...Resolved<A>[]]>
		: never;

/**
 * The response type of an optional encoder.
 */
export type OptionalEncodeResponse<T> =
	T extends Promise<unknown> ? Promise<Resolved<T> | undefined> : T | undefined;

/**
 * The value at a nested path of string keys.
 */
export type PathValue<T, K extends readonly string[]> = K extends readonly [
	infer Head extends string,
	...infer Tail extends readonly string[],
]
	? PathValue<Head extends keyof T ? T[Head] : unknown, Tail>
	: T;

/**
 * The input type of a record encoder.
 * Keys are the key encoder's input.
 */
export type RecordEncodeInput<
	K extends Encoder<unknown, Awaitable<PropertyKey>, CodecIssue, boolean>,
	V extends Encoder<unknown, unknown, CodecIssue, boolean>,
> = Record<RecordKeyOf<EncoderInput<K>>, EncoderInput<V>>;

/**
 * Issues for a record encoder.
 * Paths are the input keys, matching {@link IssuesFor} of the input record.
 */
export type RecordEncodeIssues<
	K extends Encoder<unknown, Awaitable<PropertyKey>, CodecIssue, boolean>,
	V extends Encoder<unknown, unknown, CodecIssue, boolean>,
	I extends Issue = Issue,
> =
	V extends Encoder<unknown, unknown, infer ValueIssues, boolean>
		? _Issues<
				| {
						readonly [
							key in RecordKeyOf<EncoderInput<K>>
						]: AsIssues<ValueIssues>;
				  }
				| undefined,
				I
			>
		: never;

/**
 * The response type of a record encoder.
 * Keys are the key encoder's output. A promised key output wraps the record.
 */
export type RecordEncodeResponse<
	K extends Encoder<unknown, Awaitable<PropertyKey>, CodecIssue, boolean>,
	V extends Encoder<unknown, unknown, CodecIssue, boolean>,
> = [EncoderOutput<K>] extends [Resolved<EncoderOutput<K>>]
	? Record<RecordKeyOf<EncoderOutput<K>>, EncoderOutput<V>>
	: Promise<Record<RecordKeyOf<Resolved<EncoderOutput<K>>>, EncoderOutput<V>>>;

/**
 * Whether an encoder resolves its schema asynchronously.
 */
export type SchemaAsyncOfEncoder<
	E extends Encoder<unknown, unknown, CodecIssue, boolean>,
> =
	E extends Encoder<unknown, unknown, Issues, infer SchemaAsync>
		? SchemaAsync
		: false;

/**
 * The input of a tuple of encoders.
 */
export type TupleEncodeInput<
	T extends readonly Encoder<unknown, unknown, CodecIssue, boolean>[],
> = T extends readonly [
	Encoder<infer A, unknown, CodecIssue, boolean>,
	...infer B extends readonly Encoder<unknown, unknown, CodecIssue, boolean>[],
]
	? [A, ...TupleEncodeInput<B>]
	: [];

/**
 * Issues for a tuple encoder.
 */
export type TupleEncodeIssues<
	T extends readonly Encoder<unknown, unknown, CodecIssue, boolean>[],
	I extends Issue,
> = _Issues<TupleEncodeIssueShape<T, []>, I>;

/**
 * The response type of a tuple encoder.
 */
export type TupleEncodeResponse<
	T extends readonly Encoder<unknown, unknown, CodecIssue, boolean>[],
> =
	TupleEncodersHavePromise<T> extends true
		? Promise<TupleEncodeResolved<T>>
		: TupleEncodeValues<T>;

/**
 * The input of a union encoder.
 */
export type UnionEncodeInput<
	T extends readonly Encoder<unknown, unknown, CodecIssue, boolean>[],
> = T extends readonly [
	Encoder<infer A, unknown, CodecIssue, boolean>,
	...infer B extends readonly Encoder<unknown, unknown, CodecIssue, boolean>[],
]
	? A | UnionEncodeInput<B>
	: never;

/**
 * The response type of a union encoder.
 */
export type UnionEncodeResponse<
	T extends readonly Encoder<unknown, unknown, CodecIssue, boolean>[],
> =
	UnionEncodersHavePromise<T> extends true
		? Promise<UnionEncodeResolved<T>>
		: UnionEncodeValues<T>;

type EncoderAcceptsUndefined<E> =
	E extends Encoder<any, any, any, any, infer Flag>
		? [Flag] extends [true]
			? true
			: false
		: false;

type ObjectEncodersHavePromise<
	T extends Record<string, Encoder<unknown, unknown, CodecIssue, boolean>>,
> = T extends {
	[K in keyof T]: T[K] extends Encoder<unknown, infer A, infer B, boolean>
		? Encoder<unknown, Resolved<A>, B>
		: never;
}
	? false
	: true;

type RecordKeyOf<K> = [K] extends [PropertyKey] ? K : string;

type TupleEncodeIssueShape<
	T extends readonly Encoder<unknown, unknown, CodecIssue, boolean>[],
	Counter extends unknown[],
> = T extends readonly [
	Encoder<unknown, unknown, infer A, boolean>,
	...infer B extends readonly Encoder<unknown, unknown, CodecIssue, boolean>[],
]
	? {
			readonly [key in Counter["length"]]?: AsIssues<A>;
		} & TupleEncodeIssueShape<B, [unknown, ...Counter]>
	: Record<never, never>;

type TupleEncodeResolved<
	T extends readonly Encoder<unknown, unknown, CodecIssue, boolean>[],
> = T extends readonly [
	Encoder<unknown, infer A, CodecIssue, boolean>,
	...infer B extends readonly Encoder<unknown, unknown, CodecIssue, boolean>[],
]
	? [Resolved<A>, ...TupleEncodeResolved<B>]
	: [];

type TupleEncodersHavePromise<
	T extends readonly Encoder<unknown, unknown, CodecIssue, boolean>[],
> = T extends readonly [
	Encoder<unknown, infer A, CodecIssue, boolean>,
	...infer B extends readonly Encoder<unknown, unknown, CodecIssue, boolean>[],
]
	? A extends Promise<unknown>
		? true
		: TupleEncodersHavePromise<B>
	: false;

type TupleEncodeValues<
	T extends readonly Encoder<unknown, unknown, CodecIssue, boolean>[],
> = T extends readonly [
	Encoder<unknown, infer A, CodecIssue, boolean>,
	...infer B extends readonly Encoder<unknown, unknown, CodecIssue, boolean>[],
]
	? [A, ...TupleEncodeValues<B>]
	: [];

type UnionEncodeResolved<
	T extends readonly Encoder<unknown, unknown, CodecIssue, boolean>[],
> = T extends readonly [
	Encoder<unknown, infer A, CodecIssue, boolean>,
	...infer B extends readonly Encoder<unknown, unknown, CodecIssue, boolean>[],
]
	? Resolved<A> | UnionEncodeResolved<B>
	: never;

type UnionEncodersHavePromise<
	T extends readonly Encoder<unknown, unknown, CodecIssue, boolean>[],
> = T extends readonly [
	Encoder<unknown, infer A, CodecIssue, boolean>,
	...infer B extends readonly Encoder<unknown, unknown, CodecIssue, boolean>[],
]
	? A extends Promise<unknown>
		? true
		: UnionEncodersHavePromise<B>
	: false;

type UnionEncodeValues<
	T extends readonly Encoder<unknown, unknown, CodecIssue, boolean>[],
> = T extends readonly [
	Encoder<unknown, infer A, CodecIssue, boolean>,
	...infer B extends readonly Encoder<unknown, unknown, CodecIssue, boolean>[],
]
	? A | UnionEncodeValues<B>
	: never;
