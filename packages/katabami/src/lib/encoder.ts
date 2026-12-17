import type { Decoder, IssuesFor, SchemaAsyncOf } from "../types/decoder";
import type {
	ArrayEncodeIssues,
	EncodeResult,
	Encoder,
	EncoderForValue,
	EncoderInput,
	EncoderOutput,
	FieldContainerIssues,
	FieldEncodeIssues,
	FieldValue,
	IndexContainerIssues,
	IndexEncodeIssues,
	IndexValue,
	IntersectEncoderInputs,
	MapEncodeFunctionParams,
	MapEncodeIssues,
	ObjectEncoder,
	ObjectEncoders,
	OptionalEncodeResponse,
	PathValue,
	RecordEncodeInput,
	RecordEncodeIssues,
	RecordEncodeResponse,
	SchemaAsyncOfEncoder,
	TupleEncodeInput,
	TupleEncodeIssues,
	TupleEncodeResponse,
	UnionEncodeInput,
	UnionEncodeResponse,
} from "../types/encoder";
import type { IssueMessageKeys, TypeKeys } from "../types/format";
import type { Awaitable } from "../types/helpers";
import type { CodecIssue, Issue, Issues } from "../types/issue";
import type { Primitive } from "../types/primitive";
import type { CodecSchema } from "../types/schema";
import { isRecord } from "../utils";
import { Codec } from "./decoder";
import {
	array as decodeArray,
	at as decodeAt,
	boolean as decodeBoolean,
	failed as decodeFailed,
	field as decodeField,
	index as decodeIndex,
	int as decodeInt,
	lazy as decodeLazy,
	literal as decodeLiteral,
	map as decodeMap,
	nullable as decodeNullable,
	number as decodeNumber,
	object as decodeObject,
	oneOrMore as decodeOneOrMore,
	optional as decodeOptional,
	record as decodeRecord,
	string as decodeString,
	succeed as decodeSucceed,
	tuple as decodeTuple,
	union as decodeUnion,
	value as decodeValue,
} from "./decoder";
import { createIssues } from "./issue";

type IssueArgOf<D> =
	D extends Decoder<unknown, unknown, infer I, boolean> ? I : never;

/**
 * Reuses a decoder combinator as an encoder. Both are the same Codec.
 */
const asEncoder = <E>(codec: unknown): E => codec as E;

const typeOf = (value: unknown): TypeKeys => {
	if (value === null) return "type.null";

	if (typeof value === "object") {
		return Array.isArray(value) ? "type.array" : "type.object";
	}

	return `type.${typeof value}`;
};

const unknownSchema = { kind: "unknown" } as const satisfies CodecSchema;

const passthroughField = <K extends string>(key: K) =>
	new Codec(
		(value) => {
			if (!isRecord(value)) {
				return {
					issues: createIssues("field", "issue.unexpectedType", {
						expected: "type.object",
						received: typeOf(value),
					}),
					ok: false as const,
				};
			}

			return { ok: true as const, value: value[key] };
		},
		undefined,
		{
			input: () => ({ key, kind: "field" as const, schema: unknownSchema }),
			output: () => unknownSchema,
		},
	);

const passthroughIndex = <N extends number>(index: N) =>
	new Codec(
		(value) => {
			if (!Array.isArray(value)) {
				return {
					issues: createIssues("index", "issue.unexpectedType", {
						expected: "type.array",
						received: typeOf(value),
					}),
					ok: false as const,
				};
			}

			return { ok: true as const, value: value[index] };
		},
		undefined,
		{
			input: () => ({
				index,
				kind: "index" as const,
				schema: unknownSchema,
			}),
			output: () => unknownSchema,
		},
	);

// False for required fields, primitives, and method bags.
// Stays open for `Partial<In>`, which is what makes that field optional.
type AllOptional<T> = {} extends T ? true : false;

type AtSelector<In> = {
	<const K extends readonly string[]>(
		keys: K,
	): Encoder<In, PathValue<In, K>, FieldContainerIssues<string>>;
	<
		const K extends readonly string[],
		E extends Encoder<unknown, unknown, CodecIssue, boolean>,
	>(
		keys: K,
		encoder: EncoderForValue<In, PathValue<In, K>, E>,
	): Encoder<
		In,
		EncoderOutput<E>,
		FieldEncodeIssues<E, string>,
		SchemaAsyncOfEncoder<E>
	>;
};

type AtShapeArgs<In, Out> =
	NestedPaths<In> extends infer Path
		? Path extends readonly string[]
			? [
					keys: Path,
					encoder: Encoder<PathValue<In, Path>, Out, CodecIssue, boolean>,
				]
			: never
		: never;

type AtShapeKey<In, Out> =
	NestedPaths<In> extends infer Path
		? Path extends readonly string[]
			? [PathValue<In, Path>] extends [Out]
				? Path
				: never
			: never
		: never;

type DefaultIssueEncoder<D> =
	D extends Encoder<infer In, any, infer I, infer SchemaAsync>
		? [I, IssuesFor<In>, SchemaAsync] extends [IssuesFor<In>, I, false]
			? D
			: never
		: never;

type DefaultSyncEncoder<D> =
	D extends Encoder<infer In, infer Out, infer I, infer SchemaAsync>
		? [In, Out, I, IssuesFor<In>, SchemaAsync] extends [
				Out,
				In,
				IssuesFor<In>,
				I,
				false,
			]
			? D
			: never
		: never;

type EncoderOutputOf<E> =
	E extends Encoder<any, infer Out, any, any> ? Out : never;

type EncoderWithOutput<
	E extends Encoder<unknown, unknown, CodecIssue, boolean>,
	Out,
> = [EncoderOutput<E>] extends [Out] ? E : Encoder<EncoderInput<E>, Out>;

type FieldSelector<In> = {
	<const K extends string>(
		key: K,
	): Encoder<In, FieldValue<In, K>, FieldContainerIssues<K>>;
	<
		const K extends string,
		E extends Encoder<unknown, unknown, CodecIssue, boolean>,
	>(
		key: K,
		encoder: EncoderForValue<In, FieldValue<In, K>, E>,
	): Encoder<
		In,
		EncoderOutput<E>,
		FieldEncodeIssues<E, K>,
		SchemaAsyncOfEncoder<E>
	>;
};

type FieldShapeArgs<In extends Record<string, unknown>, Out> = {
	[K in keyof In & string]: [
		key: K,
		encoder: Encoder<FieldValue<In, K>, Out, CodecIssue, boolean>,
	];
}[keyof In & string];

type FieldShapeKey<In extends Record<string, unknown>, Out> = {
	[K in keyof In & string]: [FieldValue<In, K>] extends [Out] ? K : never;
}[keyof In & string];

type IndexSelector<In> = {
	<const N extends number>(
		index: N,
	): Encoder<In, IndexValue<In, N>, IndexContainerIssues<N>>;
	<
		const N extends number,
		E extends Encoder<unknown, unknown, CodecIssue, boolean>,
	>(
		index: N,
		encoder: EncoderForValue<In, IndexValue<In, N>, E>,
	): Encoder<
		In,
		EncoderOutput<E>,
		IndexEncodeIssues<E, N>,
		SchemaAsyncOfEncoder<E>
	>;
};

type IndexShapeArgs<In extends readonly unknown[], Out> = {
	[N in Extract<keyof In, `${number}`>]: [
		index: N extends `${infer D extends number}` ? D : never,
		encoder: Encoder<In[N], Out, CodecIssue, boolean>,
	];
}[Extract<keyof In, `${number}`>];

type IndexShapeKey<In extends readonly unknown[], Out> = {
	[N in Extract<keyof In, `${number}`>]: [In[N]] extends [Out]
		? N extends `${infer D extends number}`
			? D
			: never
		: never;
}[Extract<keyof In, `${number}`>];

type NestedPaths<
	T,
	Depth extends readonly unknown[] = [],
> = Depth["length"] extends 8
	? never
	: T extends readonly unknown[]
		? never
		: T extends (...args: never) => unknown
			? never
			: T extends object
				? {
						[K in keyof T & string]:
							| [K]
							| PrependPath<K, NestedPaths<T[K], [unknown, ...Depth]>>;
					}[keyof T & string]
				: never;

// `encodeValue` only. A full `Encoder` is invariant in its issue tree, so a
// nested object is not an `Encoder<..., CodecIssue>`. A generic field leaves
// the sync/async check open, so the result may be a promise or a result.
type ObjectFieldEncoder<In, Out> = {
	encodeValue: (value: In) => EncodeResult<Out, any> | Promise<unknown>;
};

type ObjectOutput<In extends Record<string, unknown>, Out> = {
	[K in keyof In]: unknown;
} & Record<Exclude<keyof Out, keyof In>, never>;

type ObjectOutputFor<In, Out> = unknown extends In
	? Record<string, unknown>
	: [In] extends [Record<string, unknown>]
		? ObjectOutput<In, Out>
		: never;

type ObjectShape<In extends Record<string, unknown>, Out> = {
	[K in keyof In]-?: ObjectFieldEncoder<In[K], Out[K & keyof Out]>;
};

type PrependPath<Head extends string, Rest> = Rest extends readonly string[]
	? [Head, ...Rest]
	: never;

type SyncTupleEncoders<T extends readonly unknown[]> = T extends readonly [
	infer Head,
	...infer Tail,
]
	? Tail extends readonly unknown[]
		? [Encoder<any, Head, CodecIssue, boolean>, ...SyncTupleEncoders<Tail>]
		: []
	: [];

/**
 * Creates an encoder for an array.
 */
// Above the same-type overload. `Encoder<Promise<T>, Promise<T>>` would
// otherwise become `Promise<T>[]`. A generic primitive does not extend
// `Promise<unknown>`, so that call uses a later overload.
export function array<
	E extends Encoder<any, Promise<unknown>, CodecIssue, boolean>,
>(
	encoder: E,
): Encoder<
	Promise<Array<Awaited<EncoderOutputOf<E>>>>,
	Promise<Array<Awaited<EncoderOutputOf<E>>>>,
	ArrayEncodeIssues<
		E,
		| Issue<"array", "issue.invalidArrayElements", undefined>
		| Issue<
				"array",
				"issue.unexpectedType",
				{ expected: "type.array"; received: TypeKeys }
		  >
	>,
	SchemaAsyncOfEncoder<E>
>;
// Same input and output, default issues. `T` sits in the parameter so
// `string | number` stays that union. `.catch` does not match and keeps
// the element issues on the overloads below.
export function array<T>(
	encoder: Encoder<T, T, IssuesFor<T>, false>,
): Encoder<Array<T>>;
export function array<E extends Encoder<unknown, unknown, CodecIssue, boolean>>(
	encoder: E & DefaultIssueEncoder<E>,
): Encoder<Array<EncoderInput<E>>, Array<EncoderOutputOf<E>>>;
// Sync element, including a generic primitive. `ArrayEncodeResponse` would
// leave `[T] extends [Awaited<T>] ? T[] : Promise<...>` open, which is not `T[]`.
export function array<E extends Encoder<unknown, unknown, CodecIssue, boolean>>(
	encoder: E,
): Encoder<
	Array<EncoderInput<E>>,
	Array<EncoderOutputOf<E>>,
	ArrayEncodeIssues<
		E,
		| Issue<"array", "issue.invalidArrayElements", undefined>
		| Issue<
				"array",
				"issue.unexpectedType",
				{ expected: "type.array"; received: TypeKeys }
		  >
	>,
	SchemaAsyncOfEncoder<E>
>;
// Wide default: an explicit `array<T>` otherwise fills `E` with `Encoder<T>`
// and rejects issues replaced by `.catch`.
export function array<
	T,
	E extends Encoder<any, T, any, any> = Encoder<any, T, any, any>,
>(
	encoder: E,
): Encoder<
	Array<T>,
	Array<T>,
	ArrayEncodeIssues<
		E,
		| Issue<"array", "issue.invalidArrayElements", undefined>
		| Issue<
				"array",
				"issue.unexpectedType",
				{ expected: "type.array"; received: TypeKeys }
		  >
	>,
	SchemaAsyncOfEncoder<E>
>;
export function array(encoder: Encoder<any, any, any, any>) {
	return asEncoder(decodeArray(encoder as never)) as any;
}

const buildIndex = (
	index: number,
	encoder?: Encoder<unknown, unknown, CodecIssue, boolean>,
) => {
	if (encoder === undefined) return passthroughIndex(index);

	return asEncoder(decodeIndex(index, encoder as never));
};

const buildField = (
	key: string,
	encoder?: Encoder<unknown, unknown, CodecIssue, boolean>,
) => {
	if (encoder === undefined) return passthroughField(key);

	return asEncoder(decodeField(key, encoder as never));
};

const buildAt = (
	keys: readonly string[],
	encoder?: Encoder<unknown, unknown, CodecIssue, boolean>,
) => {
	if (encoder === undefined) {
		return keys.reduceRight<Encoder<unknown, unknown, CodecIssue, boolean>>(
			(inner, key) =>
				buildField(key, inner) as Encoder<
					unknown,
					unknown,
					CodecIssue,
					boolean
				>,
			value() as Encoder<unknown, unknown, CodecIssue, boolean>,
		);
	}

	return asEncoder(decodeAt(keys, encoder as never));
};

type OptionalEncoderDefined<In> = Exclude<In, null | undefined>;
/**
 * Encodes a nested field.
 * Call `at<Input>()(keys)` to keep the input type.
 * Pass `at<Input, Output>(keys, encoder)` when those types are already declared.
 * `Input` may be `unknown` when the value is not yet checked.
 * Omit the inner encoder to return the value at that path without validating it.
 */
export function at<const In>(): AtSelector<In>;
export function at<const K extends readonly string[]>(
	keys: K,
): Encoder<unknown, unknown, FieldContainerIssues<string>>;
export function at<
	const K extends readonly string[],
	E extends Encoder<unknown, unknown, CodecIssue, boolean>,
>(
	keys: K,
	encoder: E,
): Encoder<
	unknown,
	EncoderOutput<E>,
	FieldEncodeIssues<E, string>,
	SchemaAsyncOfEncoder<E>
>;
export function at<
	const In,
	const Out,
	E extends Encoder<unknown, unknown, CodecIssue, boolean> = Encoder<
		unknown,
		unknown,
		CodecIssue,
		boolean
	>,
>(
	...args: unknown extends In
		? [keys: readonly string[], encoder: EncoderWithOutput<E, Out>]
		: AtShapeArgs<In, Out>
): Encoder<In, Out>;
export function at<const In, const Out>(
	keys: AtShapeKey<In, Out>,
): Encoder<In, Out>;
export function at(
	keys?: readonly string[],
	encoder?: Encoder<unknown, unknown, CodecIssue, boolean>,
) {
	if (keys === undefined)
		return (
			path: readonly string[],
			inner?: Encoder<unknown, unknown, CodecIssue, boolean>,
		) => buildAt(path, inner);

	return buildAt(keys, encoder);
}
/**
 * An encoder for booleans.
 */
export function boolean(): Encoder<
	boolean,
	boolean,
	IssueArgOf<ReturnType<typeof decodeBoolean>>
> {
	return asEncoder(decodeBoolean());
}
export function failed<T extends IssueMessageKeys | (string & {})>(
	message: T,
): Encoder<unknown, never, IssueArgOf<ReturnType<typeof decodeFailed<T>>>>;
export function failed(): Encoder<
	unknown,
	never,
	IssueArgOf<ReturnType<typeof decodeFailed>>
>;
export function failed<
	T extends IssueMessageKeys | (string & {}) = "issue.failedToDecode",
>(message?: T) {
	return asEncoder(
		message === undefined ? decodeFailed() : decodeFailed(message),
	);
}
/**
 * Encodes one field of an object.
 * Call `field<Input>()(key)` to keep the input type.
 * Pass `field<Input, Output>(key, encoder)` when those types are already declared.
 * `Input` may be `unknown` when the value is not yet checked.
 * Omit the inner encoder to return the field value without validating it.
 */
export function field<const In>(): FieldSelector<In>;
export function field<const K extends string>(
	key: K,
): Encoder<unknown, unknown, FieldContainerIssues<K>>;
export function field<
	const K extends string,
	E extends Encoder<unknown, unknown, CodecIssue, boolean>,
>(
	key: K,
	encoder: E,
): Encoder<
	unknown,
	EncoderOutput<E>,
	FieldEncodeIssues<E, K>,
	SchemaAsyncOfEncoder<E>
>;
export function field<
	const In,
	const Out,
	E extends Encoder<unknown, unknown, CodecIssue, boolean> = Encoder<
		unknown,
		unknown,
		CodecIssue,
		boolean
	>,
>(
	...args: unknown extends In
		? [key: string, encoder: EncoderWithOutput<E, Out>]
		: [In] extends [Record<string, unknown>]
			? FieldShapeArgs<In, Out>
			: never
): Encoder<In, Out>;
export function field<const In extends Record<string, unknown>, const Out>(
	key: FieldShapeKey<In, Out>,
): Encoder<In, Out>;
export function field(
	key?: string,
	encoder?: Encoder<unknown, unknown, CodecIssue, boolean>,
) {
	if (key === undefined) {
		return (
			fieldKey: string,
			inner?: Encoder<unknown, unknown, CodecIssue, boolean>,
		) => buildField(fieldKey, inner);
	}

	return buildField(key, encoder);
}

/**
 * Returns an encoder that accepts the decoder's input and checks it with that decoder.
 */
export function from<D extends Decoder<unknown, unknown, CodecIssue, boolean>>(
	decoder: D,
): Encoder<
	D extends Decoder<infer In, any, CodecIssue, boolean> ? In : never,
	D extends Decoder<any, infer Out, CodecIssue, boolean> ? Out : never,
	D extends Decoder<unknown, unknown, infer I, boolean> ? I : never,
	SchemaAsyncOf<D>
> {
	return asEncoder(decoder);
}
/**
 * Encodes one index of an array.
 * Call `index<Input>()(index)` to keep the input type.
 * Pass `index<Input, Output>(index, encoder)` when those types are already declared.
 * `Input` may be `unknown` when the value is not yet checked.
 * Omit the inner encoder to return the element without validating it.
 */
export function index<const In extends readonly unknown[]>(): IndexSelector<In>;
export function index<const In>(): unknown extends In
	? IndexSelector<unknown>
	: never;
export function index<const N extends number>(
	index: N,
): Encoder<readonly unknown[], unknown, IndexContainerIssues<N>>;
export function index<
	const N extends number,
	E extends Encoder<unknown, unknown, CodecIssue, boolean>,
>(
	index: N,
	encoder: E,
): Encoder<
	readonly unknown[],
	EncoderOutput<E>,
	IndexEncodeIssues<E, N>,
	SchemaAsyncOfEncoder<E>
>;
export function index<
	const In,
	const Out,
	E extends Encoder<unknown, unknown, CodecIssue, boolean> = Encoder<
		unknown,
		unknown,
		CodecIssue,
		boolean
	>,
>(
	...args: unknown extends In
		? [index: number, encoder: EncoderWithOutput<E, Out>]
		: [In] extends [readonly unknown[]]
			? IndexShapeArgs<In, Out>
			: never
): Encoder<In, Out>;
export function index<const In extends readonly unknown[], const Out>(
	index: IndexShapeKey<In, Out>,
): Encoder<In, Out>;
export function index(
	index?: number,
	encoder?: Encoder<unknown, unknown, CodecIssue, boolean>,
) {
	if (index === undefined) {
		return (
			itemIndex: number,
			inner?: Encoder<unknown, unknown, CodecIssue, boolean>,
		) => buildIndex(itemIndex, inner);
	}

	return buildIndex(index, encoder);
}

/**
 * An encoder for integers.
 */
export function int(): Encoder<
	number,
	number,
	IssueArgOf<ReturnType<typeof decodeInt>>
> {
	return asEncoder(decodeInt());
}
export function lazy<In, Out, I extends CodecIssue = Issues>(
	lazyFunc: () => Encoder<In, Out, I>,
): Encoder<In, Out, I, SchemaAsyncOfEncoder<Encoder<In, Out, I>>>;
export function lazy<In, Out, I extends CodecIssue = Issues>(
	lazyFunc: () => Promise<Encoder<In, Out, I>>,
): Encoder<In, Promise<Out>, I, true>;
export function lazy<In, Out, I extends CodecIssue = Issues>(
	lazyFunc: () => Encoder<In, Out, I> | Promise<Encoder<In, Out, I>>,
) {
	return asEncoder(decodeLazy(() => lazyFunc() as never));
}

/**
 * An encoder that accepts a single literal value.
 */
export function literal<const T extends Primitive>(
	expected: T,
): Encoder<
	T,
	T,
	IssueArgOf<typeof decodeLiteral extends (expected: T) => infer R ? R : never>
>;
export function literal<T extends PropertyKey>(expected: T): Encoder<T>;
export function literal(expected: Primitive | PropertyKey) {
	return asEncoder(decodeLiteral(expected as Primitive));
}

/**
 * Runs every encoder on the same input, then combines the encoded values.
 */
export function map<T, D extends Encoder<T, T>>(
	mapFunc: (value: T) => T,
	encoder: D & DefaultSyncEncoder<D>,
): Encoder<T>;
export function map<D extends Encoder<unknown, unknown, CodecIssue, boolean>>(
	mapFunc: (value: EncoderOutputOf<D>) => EncoderOutputOf<D>,
	encoder: D & DefaultIssueEncoder<D>,
): Encoder<EncoderInput<D>, EncoderOutputOf<D>>;
export function map<
	T,
	const U extends readonly Encoder<unknown, unknown, CodecIssue, boolean>[],
>(
	mapFunc: (...args: MapEncodeFunctionParams<U>) => T,
	...encoders: U
): Encoder<
	IntersectEncoderInputs<U>,
	T,
	MapEncodeIssues<U>,
	U[number] extends Encoder<unknown, unknown, CodecIssue, infer SchemaAsync>
		? true extends SchemaAsync
			? true
			: false
		: false
>;
export function map(
	mapFunc: (...args: never[]) => unknown,
	...encoders: Array<Encoder<any, any, any, any>>
) {
	return asEncoder(
		decodeMap(mapFunc as never, ...(encoders as unknown as never[])),
	) as any;
}

/**
 * Encodes the inner value or null.
 */
export function nullable<
	D extends Encoder<unknown, unknown, CodecIssue, boolean>,
>(
	encoder: D & DefaultIssueEncoder<D>,
): Encoder<EncoderInput<D> | null, EncoderOutputOf<D> | null>;
export function nullable<
	E extends Encoder<any, Promise<unknown>, CodecIssue, boolean>,
>(
	encoder: E,
): Encoder<
	EncoderInput<E> | null,
	Promise<Awaited<EncoderOutputOf<E>> | null>,
	E extends Encoder<unknown, unknown, infer I, boolean> ? I : never,
	SchemaAsyncOfEncoder<E>
>;
export function nullable<
	E extends Encoder<unknown, unknown, CodecIssue, boolean>,
>(
	encoder: E,
): Encoder<
	EncoderInput<E> | null,
	EncoderOutputOf<E> | null,
	E extends Encoder<unknown, unknown, infer I, boolean> ? I : never,
	SchemaAsyncOfEncoder<E>
>;
export function nullable(
	encoder: Encoder<unknown, unknown, CodecIssue, boolean>,
) {
	return asEncoder(decodeNullable(encoder as never)) as any;
}

/**
 * An encoder for numbers.
 */
export function number(): Encoder<
	number,
	number,
	IssueArgOf<ReturnType<typeof decodeNumber>>
> {
	return asEncoder(decodeNumber());
}
/**
 * Encode an object whose input and output are both `T`.
 * `object<T>(encoders)` selects this overload. Each field encoder is checked by output only.
 *
 * @template {Record<string, unknown>} [T=never] Object type. Without `T`, this overload does not match.
 * @param encoders Field encoders. The encoder for key `K` must output `T[K]`.
 * @returns {Encoder<NoInfer<T>>}
 */
export function object<T extends Record<string, unknown> = never>(
	encoders: [T] extends [never]
		? never
		: T extends { [K in keyof T]-?: T[K] }
			? { [K in keyof T]-?: Encoder<any, NoInfer<T[K]>, CodecIssue, boolean> }
			: never,
): Encoder<NoInfer<T>>;
/**
 * Encode an object from sync field encoders whose input, output, and issues already match.
 * Every key of the result is required.
 *
 * @template {Record<string, Encoder<unknown, unknown, CodecIssue, boolean>>} U Field encoders.
 * @param encoders Sync field encoders with default issues.
 * @returns {Encoder<{ [K in keyof U]-?: EncoderOutputOf<U[K]> }>}
 */
export function object<
	U extends Record<string, Encoder<unknown, unknown, CodecIssue, boolean>>,
>(encoders: { [K in keyof U]: U[K] & DefaultSyncEncoder<U[K]> }): Encoder<{
	[K in keyof U]-?: EncoderOutputOf<U[K]>;
}>;
// `optional` adds `null` to an encoder input, so the DefaultIssue overload below
// infers a required `{ foo: Partial<In> | null | undefined }`. That is not
// assignable to `{ foo?: Partial<In> }`. A decoder's `optional` adds only
// `undefined`, and `{ foo: Partial<In> | undefined }` already satisfies
// `{ foo?: Partial<In> }`, so the decoder has no counterpart.
// `ObjectEncodeInput` on DefaultIssue still keeps `null`, and `undefined extends
// In | undefined` does not reduce for a naked type parameter, which breaks
// required and nullable fields. This overload matches only when every field
// inner is an all-optional, non-array object, and it stays above DefaultIssue
// because TypeScript selects the first matching overload.
/**
 * Encode an object whose fields are all optional partial objects.
 * Each key may be omitted. A present field is a `Partial` of the declared field.
 *
 * @template {Record<string, object>} In Field inputs before they are made partial and optional.
 * @template {Record<string, unknown>} Out Field outputs before they are made partial and optional.
 * @param encoders One encoder per field. It accepts `null | Partial<In[K]> | undefined` and outputs `Partial<Out[K]> | undefined`.
 * @returns {Encoder<{ [K in keyof In]?: Partial<In[K]> }, { [K in keyof Out]?: Partial<Out[K]> }>}
 */
export function object<
	In extends Record<string, object>,
	Out extends Record<string, unknown>,
>(encoders: {
	[K in keyof In & keyof Out]: [AllOptional<In[K]>] extends [false]
		? never
		: In[K] extends readonly unknown[]
			? never
			: Encoder<null | Partial<In[K]> | undefined, Partial<Out[K]> | undefined>;
}): Encoder<
	{ [K in keyof In]?: Partial<In[K]> },
	{ [K in keyof Out]?: Partial<Out[K]> }
>;
/**
 * Encode an object from field encoders with default issues.
 * Input and output may differ. Every key of the result is required.
 *
 * @template {Record<string, Encoder<unknown, unknown, CodecIssue, boolean>>} U Field encoders.
 * @param encoders Field encoders with default issues.
 * @returns {Encoder<{ [K in keyof U]-?: EncoderInput<U[K]> }, { [K in keyof U]-?: EncoderOutputOf<U[K]> }>}
 */
export function object<
	U extends Record<string, Encoder<unknown, unknown, CodecIssue, boolean>>,
>(encoders: { [K in keyof U]: U[K] & DefaultIssueEncoder<U[K]> }): Encoder<
	{ [K in keyof U]-?: EncoderInput<U[K]> },
	{ [K in keyof U]-?: EncoderOutputOf<U[K]> }
>;
/**
 * Encode an object from encoders that accept `T`.
 * The result keeps each field's issues and whether encoding is async.
 * An encoder that accepts `undefined` makes that key optional on the input.
 *
 * @template {Record<string, unknown>} T Object input.
 * @template {ObjectEncoders<T>} U Field encoders. The encoder for key `K` accepts `T[K]`.
 * @param {U} encoders Field encoders.
 * @returns {ObjectEncoder<U>}
 */
export function object<
	T extends Record<string, unknown>,
	U extends ObjectEncoders<T>,
>(encoders: U): ObjectEncoder<U>;
/**
 * Encode an object with a declared input and output.
 * Pass `object<Input, Output>(encoders)` when those types are already declared.
 * Each field encoder must accept that input field and produce that output field.
 * `Input` may be `unknown` when the value is not yet checked. Field encoders
 * are then checked by output only.
 * When `Input` is an object, `Output` must use the same keys.
 *
 * @template In Object input. `unknown` checks field encoders by output only.
 * @template Out Object output. For an object input, its keys match `In`.
 * @param encoders Field encoders for `In` and `Out`.
 * @returns {Encoder<In, Out>}
 */
export function object<
	const In,
	const Out,
	const U extends Record<
		string,
		Encoder<unknown, unknown, CodecIssue, boolean>
	> = Record<string, Encoder<unknown, unknown, CodecIssue, boolean>>,
>(
	encoders: unknown extends In
		? { [K in keyof Out]: EncoderWithOutput<U[K & keyof U], Out[K]> }
		: [Out] extends [ObjectOutputFor<In, Out>]
			? [In] extends [Record<string, unknown>]
				? ObjectShape<In, Out>
				: never
			: never,
): Encoder<In, Out>;
export function object(
	encoders: Record<string, Encoder<unknown, unknown, CodecIssue, boolean>>,
) {
	return asEncoder(decodeObject(encoders as never));
}

/**
 * Encodes a non-empty array.
 */
// Above the same-type overload so `Encoder<Promise<T>>` stays
// `Promise<[T, ...T[]]>`.
export function oneOrMore<
	E extends Encoder<any, Promise<unknown>, CodecIssue, boolean>,
>(
	encoder: E,
): Encoder<
	Promise<[Awaited<EncoderOutputOf<E>>, ...Awaited<EncoderOutputOf<E>>[]]>,
	Promise<[Awaited<EncoderOutputOf<E>>, ...Awaited<EncoderOutputOf<E>>[]]>,
	ArrayEncodeIssues<
		E,
		| Issue<"array", "issue.invalidArrayElements", undefined>
		| Issue<
				"array",
				"issue.invalidArrayLength",
				{ expected: 1; received: number }
		  >
		| Issue<
				"array",
				"issue.unexpectedType",
				{ expected: "type.array"; received: TypeKeys }
		  >
	>,
	SchemaAsyncOfEncoder<E>
>;
export function oneOrMore<T, D extends Encoder<T, T>>(
	encoder: D & DefaultSyncEncoder<D>,
): Encoder<[T, ...Array<T>]>;
export function oneOrMore<
	D extends Encoder<unknown, unknown, CodecIssue, boolean>,
>(
	encoder: D & DefaultIssueEncoder<D>,
): Encoder<
	[EncoderInput<D>, ...Array<EncoderInput<D>>],
	[EncoderOutputOf<D>, ...Array<EncoderOutputOf<D>>]
>;
export function oneOrMore<
	E extends Encoder<unknown, unknown, CodecIssue, boolean>,
>(
	encoder: E,
): Encoder<
	[EncoderInput<E>, ...EncoderInput<E>[]],
	[EncoderOutputOf<E>, ...EncoderOutputOf<E>[]],
	ArrayEncodeIssues<
		E,
		| Issue<"array", "issue.invalidArrayElements", undefined>
		| Issue<
				"array",
				"issue.invalidArrayLength",
				{ expected: 1; received: number }
		  >
		| Issue<
				"array",
				"issue.unexpectedType",
				{ expected: "type.array"; received: TypeKeys }
		  >
	>,
	SchemaAsyncOfEncoder<E>
>;
// Wide default: an explicit `oneOrMore<T>` otherwise binds `T` to the encoder.
export function oneOrMore<
	T,
	E extends Encoder<any, T, any, any> = Encoder<any, T, any, any>,
>(
	encoder: E,
): Encoder<
	[T, ...T[]],
	[T, ...T[]],
	ArrayEncodeIssues<
		E,
		| Issue<"array", "issue.invalidArrayElements", undefined>
		| Issue<
				"array",
				"issue.invalidArrayLength",
				{ expected: 1; received: number }
		  >
		| Issue<
				"array",
				"issue.unexpectedType",
				{ expected: "type.array"; received: TypeKeys }
		  >
	>,
	SchemaAsyncOfEncoder<E>
>;
export function oneOrMore(encoder: Encoder<any, any, any, any>) {
	return asEncoder(decodeOneOrMore(encoder as never)) as any;
}

/**
 * Encodes the inner value, or `undefined` when the input is null or undefined.
 * Pass `optional<Input, Output>(encoder)` when those types are already declared.
 * `Input` and `Output` are the inner types. This encoder adds `null` and
 * `undefined` to the input, and `undefined` to the output.
 * `Input` may be `unknown` when the value is not yet checked. The inner encoder
 * is then checked by output only.
 */
export function optional<
	D extends Encoder<unknown, unknown, CodecIssue, boolean>,
>(
	encoder: D & DefaultIssueEncoder<D>,
): Encoder<
	EncoderInput<D> | null | undefined,
	EncoderOutputOf<D> | undefined,
	IssuesFor<EncoderInput<D> | null | undefined>,
	false,
	true
>;
export function optional<
	E extends Encoder<any, Promise<unknown>, CodecIssue, boolean>,
>(
	encoder: E,
): Encoder<
	EncoderInput<E> | null | undefined,
	Promise<Awaited<EncoderOutputOf<E>> | undefined>,
	E extends Encoder<unknown, unknown, infer I, boolean> ? I : never,
	SchemaAsyncOfEncoder<E>,
	true
>;
export function optional<
	E extends Encoder<unknown, unknown, CodecIssue, boolean>,
>(
	encoder: E,
): Encoder<
	EncoderInput<E> | null | undefined,
	EncoderOutputOf<E> | undefined,
	E extends Encoder<unknown, unknown, infer I, boolean> ? I : never,
	SchemaAsyncOfEncoder<E>,
	true
>;
export function optional<
	const In,
	const Out,
	E extends Encoder<unknown, unknown, CodecIssue, boolean> = Encoder<
		unknown,
		unknown,
		CodecIssue,
		boolean
	>,
>(
	encoder: unknown extends In
		? EncoderWithOutput<E, Out>
		: Encoder<OptionalEncoderDefined<In>, Out, CodecIssue, boolean>,
): Encoder<
	In | null | undefined,
	OptionalEncodeResponse<Out>,
	IssuesFor<In | null | undefined>,
	false,
	true
>;
export function optional(
	encoder: Encoder<unknown, unknown, CodecIssue, boolean>,
) {
	return asEncoder(decodeOptional(encoder as never));
}

/**
 * Encodes a record.
 */
// Sync key. `RecordEncodeResponse` leaves the promise check open when the
// key output is a generic primitive.
export function record<
	K extends Encoder<unknown, PropertyKey, CodecIssue, boolean>,
	V extends Encoder<unknown, unknown, CodecIssue, boolean>,
>(
	key: K,
	value: V,
): Encoder<
	Record<EncoderInput<K> & PropertyKey, EncoderInput<V>>,
	Record<EncoderOutputOf<K> & PropertyKey, EncoderOutputOf<V>>,
	RecordEncodeIssues<
		K,
		V,
		| Issue<"record", "issue.invalidRecord", undefined>
		| Issue<"record", "issue.invalidRecordKey", { key: string }>
		| Issue<
				"record",
				"issue.unexpectedType",
				{ expected: "type.object"; received: TypeKeys }
		  >
	>,
	[SchemaAsyncOfEncoder<K>, SchemaAsyncOfEncoder<V>] extends [false, false]
		? false
		: true
>;
export function record<
	K extends Encoder<unknown, Awaitable<PropertyKey>, CodecIssue, boolean>,
	V extends Encoder<unknown, unknown, CodecIssue, boolean>,
>(
	key: K,
	value: V,
): Encoder<
	RecordEncodeInput<K, V>,
	RecordEncodeResponse<K, V>,
	RecordEncodeIssues<
		K,
		V,
		| Issue<"record", "issue.invalidRecord", undefined>
		| Issue<"record", "issue.invalidRecordKey", { key: string }>
		| Issue<
				"record",
				"issue.unexpectedType",
				{ expected: "type.object"; received: TypeKeys }
		  >
	>,
	[SchemaAsyncOfEncoder<K>, SchemaAsyncOfEncoder<V>] extends [false, false]
		? false
		: true
>;
export function record(
	key: Encoder<unknown, Awaitable<PropertyKey>, CodecIssue, boolean>,
	value: Encoder<unknown, unknown, CodecIssue, boolean>,
) {
	return asEncoder(decodeRecord(key as never, value as never));
}

/**
 * An encoder for strings.
 */
export function string(): Encoder<
	string,
	string,
	IssueArgOf<ReturnType<typeof decodeString>>
> {
	return asEncoder(decodeString());
}

/**
 * An encoder that ignores its input and always succeeds with `value`.
 */
export function succeed<T>(value: T): Encoder<unknown, T, never> {
	return asEncoder(decodeSucceed(value));
}

/**
 * Encodes a tuple.
 */
export function tuple<const T extends readonly unknown[] = never>(
	...encoders: [T] extends [never] ? never : SyncTupleEncoders<NoInfer<T>>
): Encoder<NoInfer<T>>;
export function tuple<
	A extends Encoder<
		EncoderOutputOf<A>,
		EncoderOutputOf<A>,
		CodecIssue,
		boolean
	>,
	B extends Encoder<
		EncoderOutputOf<B>,
		EncoderOutputOf<B>,
		CodecIssue,
		boolean
	>,
>(
	first: A & (DefaultSyncEncoder<A> extends never ? never : unknown),
	second: B,
): Encoder<[EncoderOutputOf<A>, EncoderOutputOf<B>]>;
export function tuple<D extends Encoder<unknown, unknown, CodecIssue, boolean>>(
	encoder: D & DefaultIssueEncoder<D>,
): Encoder<[EncoderInput<D>], [EncoderOutputOf<D>]>;
export function tuple<
	A extends Encoder<unknown, unknown, CodecIssue, boolean>,
	B extends Encoder<unknown, unknown, CodecIssue, boolean>,
>(
	first: A & DefaultIssueEncoder<A>,
	second: B,
): Encoder<
	[EncoderInput<A>, EncoderInput<B>],
	[EncoderOutputOf<A>, EncoderOutputOf<B>]
>;
export function tuple<
	A extends Encoder<unknown, unknown, CodecIssue, boolean>,
	B extends Encoder<unknown, unknown, CodecIssue, boolean>,
>(
	first: A,
	second: B & DefaultIssueEncoder<B>,
): Encoder<
	[EncoderInput<A>, EncoderInput<B>],
	[EncoderOutputOf<A>, EncoderOutputOf<B>]
>;
export function tuple<
	E extends Encoder<any, Promise<unknown>, CodecIssue, boolean>,
>(
	encoder: E,
): Encoder<
	Promise<[Awaited<EncoderOutputOf<E>>]>,
	Promise<[Awaited<EncoderOutputOf<E>>]>,
	TupleEncodeIssues<
		readonly [E],
		| Issue<"tuple:elements", "issue.invalidArrayElements", undefined>
		| Issue<
				"tuple:length",
				"issue.invalidArrayLength",
				{ expected: number; received: number }
		  >
		| Issue<
				"tuple:type",
				"issue.unexpectedType",
				{ expected: "type.array"; received: TypeKeys }
		  >
	>,
	SchemaAsyncOfEncoder<E>
>;
// One sync element. `TupleEncodeResponse` would leave the promise check open
// for a generic primitive.
export function tuple<E extends Encoder<unknown, unknown, CodecIssue, boolean>>(
	encoder: E,
): Encoder<
	[EncoderInput<E>],
	[EncoderOutputOf<E>],
	TupleEncodeIssues<
		readonly [E],
		| Issue<"tuple:elements", "issue.invalidArrayElements", undefined>
		| Issue<
				"tuple:length",
				"issue.invalidArrayLength",
				{ expected: number; received: number }
		  >
		| Issue<
				"tuple:type",
				"issue.unexpectedType",
				{ expected: "type.array"; received: TypeKeys }
		  >
	>,
	SchemaAsyncOfEncoder<E>
>;
export function tuple<
	const U extends readonly Encoder<unknown, unknown, CodecIssue, boolean>[],
>(
	...encoders: U
): Encoder<
	TupleEncodeInput<U>,
	TupleEncodeResponse<U>,
	TupleEncodeIssues<
		U,
		| Issue<"tuple:elements", "issue.invalidArrayElements", undefined>
		| Issue<
				"tuple:length",
				"issue.invalidArrayLength",
				{ expected: number; received: number }
		  >
		| Issue<
				"tuple:type",
				"issue.unexpectedType",
				{ expected: "type.array"; received: TypeKeys }
		  >
	>,
	U[number] extends Encoder<unknown, unknown, CodecIssue, infer SchemaAsync>
		? true extends SchemaAsync
			? true
			: false
		: false
>;
export function tuple(...encoders: Array<Encoder<any, any, any, any>>) {
	return asEncoder(decodeTuple(...(encoders as unknown as never[]))) as any;
}

/**
 * Encodes a value with the first encoder that accepts it.
 */
export function union<
	A extends Encoder<
		EncoderOutputOf<A>,
		EncoderOutputOf<A>,
		CodecIssue,
		boolean
	>,
	B extends Encoder<
		EncoderOutputOf<B>,
		EncoderOutputOf<B>,
		CodecIssue,
		boolean
	>,
>(
	first: A & (DefaultSyncEncoder<A> extends never ? never : unknown),
	second: B,
): Encoder<EncoderOutputOf<A> | EncoderOutputOf<B>>;
export function union<
	A extends Encoder<unknown, unknown, CodecIssue, boolean>,
	B extends Encoder<unknown, unknown, CodecIssue, boolean>,
>(
	first: A & DefaultIssueEncoder<A>,
	second: B,
): Encoder<
	EncoderInput<A> | EncoderInput<B>,
	EncoderOutputOf<A> | EncoderOutputOf<B>
>;
export function union<
	A extends Encoder<unknown, unknown, CodecIssue, boolean>,
	B extends Encoder<unknown, unknown, CodecIssue, boolean>,
>(
	first: A,
	second: B & DefaultIssueEncoder<B>,
): Encoder<
	EncoderInput<A> | EncoderInput<B>,
	EncoderOutputOf<A> | EncoderOutputOf<B>
>;
export function union<
	const U extends readonly Encoder<unknown, unknown, CodecIssue, boolean>[],
>(
	...encoders: U
): Encoder<
	UnionEncodeInput<U>,
	UnionEncodeResponse<U>,
	IssueArgOf<ReturnType<typeof decodeUnion>>,
	U[number] extends Encoder<unknown, unknown, CodecIssue, infer SchemaAsync>
		? true extends SchemaAsync
			? true
			: false
		: false
>;
export function union<T>(
	...encoders: Array<Encoder<any, T, CodecIssue, boolean>>
): Encoder<T>;
export function union(...encoders: Array<Encoder<any, any, any, any>>) {
	return asEncoder(decodeUnion(...(encoders as unknown as never[]))) as any;
}

/**
 * An encoder that returns its input unchanged.
 */
export function value<T = unknown>(): Encoder<T, T, never> {
	return asEncoder(decodeValue<T>());
}
