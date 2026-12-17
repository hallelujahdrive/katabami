import type {
	ArrayDecodeIssues,
	ArrayDecodeResponse,
	AsIssues,
	AtDecoder,
	Awaitable,
	CatchFunction,
	CodecIssue,
	CodecSchema,
	CodecSchemaOverride,
	DecodeResult,
	DecoderInput,
	Err,
	FieldDecodeIssues,
	FieldDecodeResponse,
	Decoder as IDecoder,
	IndexDecodeIssues,
	IndexDecodeResponse,
	Issue,
	IssueMessageKeys,
	IssuesFor,
	Issues,
	IssuesOfType,
	MapDecodeFunction,
	MapDecodeFunctionParams,
	MapDecodeIssues,
	MapDecodeResponse,
	MergeIssues,
	NullableDecodeResponse,
	ObjectDecodeIssues,
	ObjectDecodeResponse,
	ObjectDecoders,
	OneOrMoreDecodeResponse,
	OptionalDecodeResponse,
	Primitive,
	RecordDecodeInput,
	RecordDecodeIssues,
	RecordDecodeResponse,
	Resolved,
	Result,
	SchemaAsyncOf,
	SchemaResult,
	StandardSchemaV1,
	TupleDecodeIssues,
	TupleDecodeResponse,
	TupleDecoders,
	TupleSchemaHasPromise,
	TypeKeys,
	TypeOf,
	UnionDecodeIssues,
	UnionDecodeResponse,
	UnionDecoders,
	ObjectDecoder,
	UnionContainerIssues,
} from "../types";
import { isRecord } from "../utils";
import { OutputSchemaAccessError } from "./error";
import { createIssues, flattenIssues, getIssueMessage } from "./issue";

/**
 * The decode function for a decoder.
 */
type DecodeFunction<T, Is extends Issues = IssuesOfType<TypeOf<T>>> = (
	value: unknown,
) => Awaitable<Result<T, Is>>;

/**
 * The type key {@link typeOf} reports for a literal.
 * String, number, and boolean literals widen to their primitive type.
 */
type LiteralTypeKey<T> = `type.${T extends null
	? "null"
	: T extends string
		? "string"
		: T extends number
			? "number"
			: T extends boolean
				? "boolean"
				: never}`;

type SchemaDecoder = IDecoder<unknown, unknown, CodecIssue, boolean>;

type SchemaDescriptor = {
	readonly input: () => Awaitable<CodecSchema>;
	readonly output: () => Awaitable<CodecSchema>;
};

const inaccessibleOutputSchema = (): never => {
	throw new OutputSchemaAccessError();
};

const pairedSchemaDescriptor = (
	input: () => Awaitable<CodecSchema>,
	output: () => Awaitable<CodecSchema> = input,
): SchemaDescriptor => ({ input, output });

const booleanSchema = { kind: "boolean" } as const satisfies CodecSchema;
const integerSchema = { kind: "integer" } as const satisfies CodecSchema;
const neverSchema = { kind: "never" } as const satisfies CodecSchema;
const numberSchema = { kind: "number" } as const satisfies CodecSchema;
const stringSchema = { kind: "string" } as const satisfies CodecSchema;
const unknownSchema = { kind: "unknown" } as const satisfies CodecSchema;

const arraySchema = (element: CodecSchema, minItems?: number): CodecSchema =>
	minItems === undefined
		? { element, kind: "array" }
		: { element, kind: "array", minItems };

const literalSchema = <T extends Primitive>(value: T): CodecSchema => ({
	kind: "literal",
	value,
});

const fieldSchema = (key: string, schema: CodecSchema): CodecSchema => ({
	key,
	kind: "field",
	schema,
});

const indexSchema = (index: number, schema: CodecSchema): CodecSchema => ({
	index,
	kind: "index",
	schema,
});

const mapSchema = (schemas: readonly CodecSchema[]): CodecSchema => ({
	kind: "map",
	schemas,
});

const nullableSchema = (schema: CodecSchema): CodecSchema => ({
	kind: "nullable",
	schema,
});

const objectSchema = (
	properties: Readonly<Record<string, CodecSchema>>,
): CodecSchema => ({
	kind: "object",
	properties,
});

const optionalSchema = (schema: CodecSchema): CodecSchema => ({
	kind: "optional",
	schema,
});

const recordSchema = (key: CodecSchema, value: CodecSchema): CodecSchema => ({
	key,
	kind: "record",
	value,
});

const tupleSchema = (elements: readonly CodecSchema[]): CodecSchema => ({
	elements,
	kind: "tuple",
});

const unionSchema = (variants: readonly CodecSchema[]): CodecSchema => ({
	kind: "union",
	variants,
});

const mapAwaitable = <T, U>(
	value: Awaitable<T>,
	mapper: (value: T) => U,
): Awaitable<U> => {
	if (value instanceof Promise) {
		return value.then(mapper);
	}

	return mapper(value);
};

const returnsPromise = (fn: (value: never) => unknown): boolean => {
	try {
		return fn(undefined as never) instanceof Promise;
	} catch {
		return false;
	}
};

const isDecoderAsync = (decoder: unknown): boolean =>
	decoder instanceof Codec && decoder.isAsync;

const anyDecoderAsync = (decoders: readonly IDecoder<unknown>[]): boolean =>
	decoders.some(isDecoderAsync);

const recordDecoderAsync = (
	decoders: Record<string, IDecoder<unknown>>,
): boolean => Object.values(decoders).some(isDecoderAsync);

const toDecodeResult = <T, I extends Issues>(
	result: Awaitable<Result<T, I>>,
	isAsync: boolean,
): Awaitable<Result<T, I>> => {
	if (!isAsync || result instanceof Promise) return result;

	return Promise.resolve(result);
};

const flatMapAwaitable = <T, U>(
	value: Awaitable<T>,
	mapper: (value: T) => Awaitable<U>,
): Awaitable<U> => mapAwaitable(value, mapper) as Awaitable<U>;

const allAwaitable = <T>(values: readonly Awaitable<T>[]): Awaitable<T[]> => {
	if (values.some((value) => value instanceof Promise)) {
		return Promise.all(values);
	}

	return values as T[];
};

const resolveAwaitablePairs = <K, T>(
	pairs: readonly (readonly [K, Awaitable<T>])[],
): Awaitable<Array<[K, T]>> =>
	allAwaitable(
		pairs.map(([key, value]) =>
			mapAwaitable(value, (resolved) => [key, resolved] as [K, T]),
		),
	);

const arraySchemaDescriptor = (
	decoder: SchemaDecoder,
	minItems?: number,
): SchemaDescriptor =>
	pairedSchemaDescriptor(
		() =>
			mapAwaitable(decoder.getInputSchema(), (schema) =>
				arraySchema(schema, minItems),
			),
		() =>
			mapAwaitable(decoder.getOutputSchema(), (schema) =>
				arraySchema(schema, minItems),
			),
	);

const fieldSchemaDescriptor = (
	key: string,
	decoder: SchemaDecoder,
): SchemaDescriptor =>
	pairedSchemaDescriptor(
		() =>
			mapAwaitable(decoder.getInputSchema(), (schema) =>
				fieldSchema(key, schema),
			),
		() => decoder.getOutputSchema(),
	);

const indexSchemaDescriptor = (
	index: number,
	decoder: SchemaDecoder,
): SchemaDescriptor =>
	pairedSchemaDescriptor(
		() =>
			mapAwaitable(decoder.getInputSchema(), (schema) =>
				indexSchema(index, schema),
			),
		() => decoder.getOutputSchema(),
	);

const lazySchemaDescriptor = (
	lazyFunc: () => Awaitable<SchemaDecoder>,
): SchemaDescriptor => {
	let cached: Awaitable<SchemaDecoder> | undefined;
	const resolveDecoder = () => {
		cached ??= lazyFunc();

		return cached;
	};

	return pairedSchemaDescriptor(
		() =>
			flatMapAwaitable(resolveDecoder(), (decoder) => decoder.getInputSchema()),
		() =>
			flatMapAwaitable(resolveDecoder(), (decoder) =>
				decoder.getOutputSchema(),
			),
	);
};

const mapSchemaDescriptor = (
	decoders: readonly SchemaDecoder[],
): SchemaDescriptor =>
	pairedSchemaDescriptor(() =>
		mapAwaitable(
			allAwaitable(decoders.map((decoder) => decoder.getInputSchema())),
			(schemas) => mapSchema(schemas),
		),
	);

const nullableSchemaDescriptor = (decoder: SchemaDecoder): SchemaDescriptor =>
	pairedSchemaDescriptor(
		() =>
			mapAwaitable(decoder.getInputSchema(), (schema) =>
				nullableSchema(schema),
			),
		() =>
			mapAwaitable(decoder.getOutputSchema(), (schema) =>
				nullableSchema(schema),
			),
	);

const objectPropertiesSchema = (
	decoders: Readonly<Record<string, SchemaDecoder>>,
	select: (decoder: SchemaDecoder) => Awaitable<CodecSchema>,
): Awaitable<CodecSchema> => {
	const entries = Object.entries(decoders).map(([key, decoder]) =>
		mapAwaitable(select(decoder), (schema) => [key, schema] as const),
	);

	return mapAwaitable(allAwaitable(entries), (resolved) =>
		objectSchema(Object.fromEntries(resolved)),
	);
};

const objectSchemaDescriptor = (
	decoders: Readonly<Record<string, SchemaDecoder>>,
): SchemaDescriptor =>
	pairedSchemaDescriptor(
		() =>
			objectPropertiesSchema(decoders, (decoder) => decoder.getInputSchema()),
		() =>
			objectPropertiesSchema(decoders, (decoder) => decoder.getOutputSchema()),
	);

const optionalSchemaDescriptor = (decoder: SchemaDecoder): SchemaDescriptor =>
	pairedSchemaDescriptor(
		() =>
			mapAwaitable(decoder.getInputSchema(), (schema) =>
				optionalSchema(schema),
			),
		() =>
			mapAwaitable(decoder.getOutputSchema(), (schema) =>
				optionalSchema(schema),
			),
	);

const recordSchemaDescriptor = (
	key: SchemaDecoder,
	value: SchemaDecoder,
): SchemaDescriptor => {
	const resolve = (
		select: (decoder: SchemaDecoder) => Awaitable<CodecSchema>,
	): Awaitable<CodecSchema> =>
		mapAwaitable(allAwaitable([select(key), select(value)]), (schemas) => {
			const [keySchema, valueSchema] = schemas as [CodecSchema, CodecSchema];

			return recordSchema(keySchema, valueSchema);
		});

	return pairedSchemaDescriptor(
		() => resolve((decoder) => decoder.getInputSchema()),
		() => resolve((decoder) => decoder.getOutputSchema()),
	);
};

const staticSchemaDescriptor = (schema: CodecSchema): SchemaDescriptor =>
	pairedSchemaDescriptor(() => schema);

const listSchemaDescriptor = (
	decoders: readonly SchemaDecoder[],
	combine: (schemas: readonly CodecSchema[]) => CodecSchema,
): SchemaDescriptor =>
	pairedSchemaDescriptor(
		() =>
			mapAwaitable(
				allAwaitable(decoders.map((decoder) => decoder.getInputSchema())),
				combine,
			),
		() =>
			mapAwaitable(
				allAwaitable(decoders.map((decoder) => decoder.getOutputSchema())),
				combine,
			),
	);

const tupleSchemaDescriptor = (
	decoders: readonly SchemaDecoder[],
): SchemaDescriptor => listSchemaDescriptor(decoders, tupleSchema);

const unionSchemaDescriptor = (
	decoders: readonly SchemaDecoder[],
): SchemaDescriptor => listSchemaDescriptor(decoders, unionSchema);

/**
 * Creates a decoder that always succeeds with the given value.
 * @template T The type of the value.
 * @returns {IDecoder<T, T, never>} A decoder that always returns the given value.
 */
export function value<T = unknown>(): IDecoder<T, T, never> {
	return valueDecoder as unknown as IDecoder<T, T, never>;
}

/**
 * Implementation of the Decoder interface.
 */
export class Codec<
	T,
	I extends CodecIssue = IssuesOfType<TypeOf<T>>,
	SchemaAsync extends boolean = false,
	In = T,
> implements IDecoder<In, T, I, SchemaAsync> {
	readonly isAsync: boolean;

	/**
	 * The Standard Schema properties.
	 * @returns {StandardSchemaV1.Props<In, Resolved<T>>} The Standard Schema properties.
	 */
	get "~standard"(): StandardSchemaV1.Props<In, Resolved<T>> {
		return {
			validate: (value, options) => {
				return flatMapAwaitable(this._decode(value), (res) => {
					if (!res.ok) {
						return {
							issues: flattenIssues(
								res.issues,
								options?.libraryOptions?.formatter,
							),
						};
					}

					return flatMapAwaitable(
						res.value as Awaitable<Resolved<T>>,
						(value) => ({ value }),
					);
				}) as
					| Promise<StandardSchemaV1.Result<Resolved<T>>>
					| StandardSchemaV1.Result<Resolved<T>>;
			},
			vendor: "katabami",
			version: 1,
		};
	}

	/**
	 * @constructor
	 * @param {DecodeFunction<T, I>} decodeFunc - The decode function.
	 * @param {CatchFunction<T, Issues, I>} cacheFunc - The cache function.
	 * @param {SchemaDescriptor} schemaDescriptor - Resolves the accepted-value schema.
	 */
	constructor(
		private readonly decodeFunc: DecodeFunction<T, Issues>,
		private readonly cacheFunc: CatchFunction<T, Issues, I> | undefined,
		private readonly schemaDescriptor: SchemaDescriptor,
		isAsync = false,
	) {
		this.isAsync = isAsync;
	}

	/**
	 * Returns a decoder with the same decode behavior and a replaced schema.
	 */
	public static replaceSchema<U, J extends CodecIssue, In = U>(
		decoder: Codec<U, J, boolean, In>,
		schema: CodecSchema | CodecSchemaOverride,
	): Codec<U, J, boolean, In> {
		const inputSchema = "kind" in schema ? schema : schema.input;
		const outputSchema = "kind" in schema ? schema : schema.output;

		return new Codec<U, J, boolean, In>(
			decoder.decodeFunc,
			decoder.cacheFunc,
			{
				input:
					inputSchema === undefined
						? decoder.schemaDescriptor.input
						: () => inputSchema,
				output:
					outputSchema === undefined
						? decoder.schemaDescriptor.output
						: () => outputSchema,
			},
			decoder.isAsync,
		);
	}

	/**
	 * Applies another decoder to the decoded value.
	 * @template U The input of the next decoder.
	 * @template V The output of the next decoder.
	 * @template {IssuesOfType<TypeOf<V>>} J
	 * @param {(value: Resolved<T>) => Awaitable<IDecoder<U, V, J>>} nextFunc
	 * @returns {IDecoder<In, V, MergeIssues<AsIssues<I>, AsIssues<J>>, SchemaAsync>}
	 */
	public andThen<U, V = U, J extends CodecIssue = IssuesOfType<TypeOf<V>>>(
		nextFunc: (value: Resolved<T>) => Awaitable<IDecoder<U, V, J>>,
	): IDecoder<In, V, MergeIssues<AsIssues<I>, AsIssues<J>>, SchemaAsync> {
		return new Codec<V, MergeIssues<AsIssues<I>, AsIssues<J>>, SchemaAsync, In>(
			(andThenFunc<T, V, I, J>).call(
				this,
				nextFunc as unknown as (
					value: Resolved<T>,
				) => Awaitable<IDecoder<unknown, V, J>>,
			) as DecodeFunction<V, MergeIssues<AsIssues<I>, AsIssues<J>>>,
			undefined,
			{
				input: this.schemaDescriptor.input,
				output: inaccessibleOutputSchema,
			},
			this.isAsync ||
				returnsPromise(nextFunc as unknown as (value: never) => unknown),
		);
	}

	/**
	 * Catches and transforms issues during decoding.
	 * @template K
	 * @param {CatchFunction<T, I, K>} catchFunc
	 * @returns {IDecoder<In, T, K, SchemaAsync>}
	 */
	public catch<K extends CodecIssue>(
		catchFunc: CatchFunction<T, I, K>,
	): IDecoder<In, T, K, SchemaAsync> {
		return new Codec<T, K, SchemaAsync, In>(
			this.decodeFunc,
			catchFunc as CatchFunction<T, Issues, K>,
			this.schemaDescriptor,
			this.isAsync,
		) as unknown as IDecoder<In, T, K, SchemaAsync>;
	}

	/**
	 * Decodes a string as T.
	 * When T is Promise, returns Promise; otherwise returns Result.
	 * @param {string} value The string to decode as T.
	 * @returns {DecodeResult<T, MergeIssues<AsIssues<I>, Issues<Issue<"parseJson", never>>>>} The decoded value or an error with issues.
	 */
	public decodeString(
		value: string,
	): DecodeResult<
		T,
		MergeIssues<AsIssues<I>, Issues<Issue<"parseJson", never>>>
	> {
		try {
			const _value = JSON.parse(value);

			return this.decodeValue(_value) as unknown as DecodeResult<
				T,
				MergeIssues<AsIssues<I>, Issues<Issue<"parseJson", never>>>
			>;
		} catch {
			return toDecodeResult(
				{
					issues: createIssues("parseJson", "issue.failedToDecode"),
					ok: false,
				},
				this.isAsync,
			) as DecodeResult<
				T,
				MergeIssues<AsIssues<I>, Issues<Issue<"parseJson", never>>>
			>;
		}
	}

	/**
	 * Decodes an unknown value as T.
	 * When T is Promise, returns Promise<Result<Resolved<T>, AsIssues<I>>>; otherwise returns Result<T, AsIssues<I>>.
	 * @param {unknown} value
	 * @returns {DecodeResult<T, AsIssues<I>>} The decoded value or an error with issues.
	 */
	public decodeValue(value: unknown): DecodeResult<T, AsIssues<I>> {
		const res = this._decode(value);

		return toDecodeResult(
			mapAwaitable(res, (res) => {
				if (!res.ok) return res;

				return mapAwaitable(res.value, (value) => ({
					ok: true,
					value,
				})) as Result<Resolved<T>, AsIssues<I>>;
			}),
			this.isAsync,
		) as DecodeResult<T, AsIssues<I>>;
	}

	/**
	 * Encodes a typed value as JSON text.
	 * When encoding is async, returns Promise; otherwise returns Result.
	 */
	public encodeString(
		value: In,
	): DecodeResult<
		string,
		MergeIssues<AsIssues<I>, Issues<Issue<"serializeJson", never>>>
	> {
		const encoded = this.encodeValue(value);

		const finish = (
			result: Result<Resolved<T>, AsIssues<I>>,
		): Result<
			string,
			MergeIssues<AsIssues<I>, Issues<Issue<"serializeJson", never>>>
		> => {
			if (!result.ok) {
				return result as Result<
					string,
					MergeIssues<AsIssues<I>, Issues<Issue<"serializeJson", never>>>
				>;
			}

			try {
				const text = JSON.stringify(result.value);

				if (typeof text !== "string") {
					return {
						issues: createIssues(
							"serializeJson",
							"issue.failedToEncode",
						) as MergeIssues<
							AsIssues<I>,
							Issues<Issue<"serializeJson", never>>
						>,
						ok: false,
					};
				}

				return { ok: true, value: text };
			} catch {
				return {
					issues: createIssues(
						"serializeJson",
						"issue.failedToEncode",
					) as MergeIssues<AsIssues<I>, Issues<Issue<"serializeJson", never>>>,
					ok: false,
				};
			}
		};

		return toDecodeResult(
			mapAwaitable(
				encoded as Awaitable<Result<Resolved<T>, AsIssues<I>>>,
				finish,
			),
			this.isAsync,
		) as DecodeResult<
			string,
			MergeIssues<AsIssues<I>, Issues<Issue<"serializeJson", never>>>
		>;
	}

	/**
	 * Encodes a typed value as T.
	 * When T is Promise, returns Promise<Result<Resolved<T>, AsIssues<I>>>; otherwise returns Result<T, AsIssues<I>>.
	 */
	public encodeValue(value: In): DecodeResult<T, AsIssues<I>> {
		return this.decodeValue(value);
	}

	/**
	 * Returns the minimal schema describing the values this decoder accepts.
	 */
	public getInputSchema(): SchemaResult<SchemaAsync> {
		return this.schemaDescriptor.input() as SchemaResult<SchemaAsync>;
	}

	/**
	 * Returns the schema of values this decoder produces.
	 */
	public getOutputSchema(): SchemaResult<SchemaAsync> {
		return this.schemaDescriptor.output() as SchemaResult<SchemaAsync>;
	}

	/**
	 * @template U
	 * @param {MapFunction<T, U>} _mapFunc
	 * @returns {IDecoder<In, U, I, SchemaAsync>}
	 */
	public map<U>(
		_mapFunc: (value: Resolved<T>) => U,
	): IDecoder<In, U, I, SchemaAsync> {
		return new Codec<U, I, SchemaAsync, In>(
			(mapFunc<T, U, I>).call(this, _mapFunc) as DecodeFunction<U, AsIssues<I>>,
			undefined,
			{
				input: this.schemaDescriptor.input,
				output: inaccessibleOutputSchema,
			},
			this.isAsync ||
				returnsPromise(_mapFunc as unknown as (value: never) => unknown),
		);
	}

	/**
	 * Internal decode function.
	 * @param {unknown} value The value to decode.
	 * @returns {Awaitable<Result<T, AsIssues<I>>>} The decoded value or an error with issues.
	 * @private
	 */
	private _decode(value: unknown): Awaitable<Result<T, AsIssues<I>>> {
		const result = this.decodeFunc(value);

		return mapAwaitable(result, (r) => {
			if (r.ok || !this.cacheFunc) return r as Result<T, AsIssues<I>>;
			return this.cacheFunc(r.issues);
		});
	}
}

/**
 * Applies another decoder to the decoded value.
 * @template T
 * @template V The output of the next decoder.
 * @template {IssuesOfType<TypeOf<T>>} I
 * @template {IssuesOfType<TypeOf<V>>} J
 * @param {(value: Resolved<T>) => Awaitable<IDecoder<unknown, V, J>>} nextFunc
 * @returns {IDecoder<unknown, V, I | J>}
 */
function andThenFunc<
	T,
	V,
	I extends CodecIssue = IssuesOfType<TypeOf<T>>,
	J extends CodecIssue = IssuesOfType<TypeOf<V>>,
>(
	this: Codec<T, I, boolean, unknown>,
	nextFunc: (value: Resolved<T>) => Awaitable<IDecoder<unknown, V, J>>,
): (value: unknown) => Awaitable<Result<V, AsIssues<I> | AsIssues<J>>> {
	return (value) => {
		const res = this.decodeValue(value);

		return mapAwaitable(
			res as Awaitable<Result<Resolved<T>, AsIssues<I>>>,
			(res) => {
				if (!res.ok) return res as Result<V, AsIssues<I> | AsIssues<J>>;

				return andThenHelper<T, V, I, J>(
					nextFunc(res.value as Resolved<T>),
					value,
				);
			},
		) as Awaitable<Result<V, AsIssues<I> | AsIssues<J>>>;
	};
}

/**
 * Applies another decoder to the decoded value.
 * @template T
 * @template V The output of the next decoder.
 * @template {IssuesOfType<TypeOf<T>>} I
 * @template {IssuesOfType<TypeOf<V>>} J
 * @param {Awaitable<IDecoder<unknown, V, J>>} nextDecoder
 * @param {unknown} value
 * @returns {Awaitable<Result<V, I | J>>}
 */
function andThenHelper<
	T,
	V,
	I extends CodecIssue = IssuesOfType<TypeOf<T>>,
	J extends CodecIssue = IssuesOfType<TypeOf<V>>,
>(
	nextDecoder: Awaitable<IDecoder<unknown, V, J>>,
	value: unknown,
): Awaitable<Result<V, AsIssues<I> | AsIssues<J>>> {
	return mapAwaitable(nextDecoder, (nextDecoder) =>
		nextDecoder.decodeValue(value),
	) as Result<V, AsIssues<I> | AsIssues<J>>;
}

function mapFunc<T, U, I extends CodecIssue = IssuesOfType<TypeOf<T>>>(
	this: Codec<T, I, boolean, unknown>,
	_mapFunc: (value: Resolved<T>) => Awaitable<U>,
): (value: unknown) => Awaitable<Result<U, AsIssues<I>>> {
	return (value: unknown) => {
		const res = this.decodeValue(value);

		return flatMapAwaitable(
			res as Awaitable<Result<Resolved<T>, AsIssues<I>>>,
			(res) => {
				if (!res.ok) return res;

				return flatMapAwaitable(
					res.value as Awaitable<Resolved<T>>,
					(resolved) =>
						flatMapAwaitable(_mapFunc(resolved), (value) => ({
							ok: true,
							value,
						})),
				);
			},
		);
	};
}

/**
 * Determines the type of a given value.
 *
 * @param {unknown} value - The value to check the type of.
 * @returns {TypeKeys} - A string representing the type of the value.
 */
const typeOf = (value: unknown): TypeKeys => {
	if (value === null) return "type.null";

	if (typeof value === "object") {
		return Array.isArray(value) ? "type.array" : "type.object";
	}

	return `type.${typeof value}`;
};

/**
 * A decoder for booleans.
 */
const booleanDecoder = new Codec<
	boolean,
	Issue<
		"boolean",
		"issue.unexpectedType",
		{ expected: "type.boolean"; received: TypeKeys }
	>
>(
	(value) => {
		if (typeof value === "boolean") return { ok: true, value };

		return {
			issues: createIssues("boolean", "issue.unexpectedType", {
				expected: "type.boolean",
				received: typeOf(value),
			}),
			ok: false,
		};
	},
	undefined,
	staticSchemaDescriptor(booleanSchema),
);

/**
 * A decoder that always fails with the given message and issues.
 * @template {string} T - The type of the message.
 * @param {T} message - The message to fail with.
 * @returns {DecodeFunction<never, Issues<Issue<"failed", T, never>>>} A decoder that always fails with the given message and issues.
 */
const decodeFailedFunc =
	<T extends string>(
		message: T,
	): DecodeFunction<never, Issues<Issue<"failed", T, never>>> =>
	() => {
		return {
			issues: createIssues("failed", message),
			ok: false,
		};
	};

/**
 * A decoder that always fails with the given message and issues.
 * @returns {DecodeFunction<never, Issues<Issue<"failed", "issue.failedToDecode", never>>>} A decoder that always fails with the given message and issues.
 */
const failedDecoder = new Codec<
	never,
	Issue<"failed", "issue.failedToDecode", never>
>(
	decodeFailedFunc("issue.failedToDecode"),
	undefined,
	staticSchemaDescriptor(neverSchema),
);

/**
 * A decoder for integers.
 */
const integerDecoder = new Codec<
	number,
	Issue<
		"integer",
		"issue.unexpectedType",
		{ expected: "type.integer" | "type.number"; received: TypeKeys }
	>
>(
	(value) => {
		// If the value is not a number, return an error.
		if (typeof value !== "number") {
			return {
				issues: createIssues("integer", "issue.unexpectedType", {
					expected: "type.number",
					received: typeOf(value),
				}),
				ok: false,
			};
		}

		// If the value is not an integer, return an error.
		if (!Number.isInteger(value)) {
			return {
				issues: createIssues("integer", "issue.unexpectedType", {
					expected: "type.integer",
					received: "type.float",
				}),
				ok: false,
			};
		}

		// If the value is an integer, return the value.
		return { ok: true, value };
	},
	undefined,
	staticSchemaDescriptor(integerSchema),
);

/**
 * A decoder for numbers.
 */
const numberDecoder = new Codec<
	number,
	Issue<
		"number",
		"issue.unexpectedType",
		{ expected: "type.number"; received: TypeKeys }
	>
>(
	(value) => {
		if (typeof value === "number") return { ok: true, value };

		return {
			issues: createIssues("number", "issue.unexpectedType", {
				expected: "type.number",
				received: typeOf(value),
			}),
			ok: false,
		};
	},
	undefined,
	staticSchemaDescriptor(numberSchema),
);

/**
 * A decoder for strings.
 */
const stringDecoder = new Codec<
	string,
	Issue<
		"string",
		"issue.unexpectedType",
		{ expected: "type.string"; received: TypeKeys }
	>
>(
	(value) => {
		if (typeof value === "string") return { ok: true, value };

		return {
			issues: createIssues("string", "issue.unexpectedType", {
				expected: "type.string",
				received: typeOf(value),
			}),
			ok: false,
		};
	},
	undefined,
	staticSchemaDescriptor(stringSchema),
);

/**
 * Creates a decoder that always succeeds with the given value.
 * @param {unknown} value - The value to return.
 * @returns {DecodeFunction<unknown>} A decoder that always returns the given value.
 */
const valueDecoder = new Codec<unknown, never>(
	(value) => {
		return { ok: true, value };
	},
	undefined,
	staticSchemaDescriptor(unknownSchema),
);

/**
 * Creates a decoder that decodes an array.
 * @template T - The type of the array elements.
 * @template {IDecoder<T>} U - The decoder to use.
 * @param {U} decoder - The decoder to use.
 * @returns {DecodeFunction<Array<T>, ArrayDecodeIssues<U, Issue<"array", "issue.invalidArrayElements", undefined>>>} A decoder that decodes an array.
 */
const decodeArrayFunc =
	<T, U extends IDecoder<any, T, any, any>>(
		decoder: U,
	): DecodeFunction<
		ArrayDecodeResponse<U>,
		ArrayDecodeIssues<
			U,
			| Issue<"array", "issue.invalidArrayElements", undefined>
			| Issue<
					"array",
					"issue.unexpectedType",
					{ expected: "type.array"; received: TypeKeys }
			  >
		>
	> =>
	(value) => {
		if (!Array.isArray(value))
			return {
				issues: createIssues("array", "issue.unexpectedType", {
					expected: "type.array",
					received: typeOf(value),
				}) as unknown as ArrayDecodeIssues<
					U,
					Issue<
						"array",
						"issue.unexpectedType",
						{ expected: "type.array"; received: TypeKeys }
					>
				>,
				ok: false,
			};

		const results = value.map<[number, Awaitable<Result<unknown, Issues>>]>(
			(value, i) => [i, decoder.decodeValue(value)],
		);

		return mapAwaitable(resolveAwaitablePairs(results), (resolved) =>
			decodeArrayHelper(resolved),
		);
	};

/**
 * Creates a decoder that decodes an array.
 * @template T - The type of the array elements.
 * @template {IDecoder<T>} U - The decoder to use.
 * @param {Array<[number, Result<unknown, Issues>]>} results - The results of the decoders.
 * @returns {Result<ArrayDecodeResponse<U>, ArrayDecodeIssues<U, Issue<"array", "issue.invalidArrayElements", undefined>>>} The result of the array decoder.
 */
const decodeArrayHelper = <T, U extends IDecoder<any, T, any, any>>(
	results: Array<[number, Result<unknown, Issues>]>,
): Result<
	ArrayDecodeResponse<U>,
	ArrayDecodeIssues<U, Issue<"array", "issue.invalidArrayElements", undefined>>
> => {
	const issues = results.filter(([_, result]) => !result.ok);

	if (issues.length > 0) {
		return {
			issues: createIssues(
				"array",
				"issue.invalidArrayElements",
				undefined,
				Object.fromEntries(issues.map(([i, result]) => [i, result.issues])),
			) as unknown as ArrayDecodeIssues<
				U,
				Issue<"array", string, { expected: string; received: string }>
			>,
			ok: false,
		};
	}

	return {
		ok: true,
		value: results.map(([_, result]) => result.value) as ArrayDecodeResponse<U>,
	};
};

/**
 * Creates a decoder that decodes a non-empty array.
 * @template T - The type of the array elements.
 * @template {IDecoder<T>} U - The decoder to use.
 * @param {U} decoder - The decoder to use.
 * @returns {DecodeFunction<OneOrMoreDecodeResponse<U>, ArrayDecodeIssues<U, Issue<"array", "issue.invalidArrayElements", undefined> | Issue<"array", "issue.invalidArrayLength", { expected: 1; received: number }> | Issue<"array", "issue.unexpectedType", { expected: "type.array"; received: TypeKeys }>>>} A decoder that decodes a non-empty array.
 */
const decodeOneOrMoreFunc =
	<T, U extends IDecoder<any, T, any, any>>(
		decoder: U,
	): DecodeFunction<
		OneOrMoreDecodeResponse<U>,
		ArrayDecodeIssues<
			U,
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
		>
	> =>
	(value) => {
		if (Array.isArray(value) && value.length === 0) {
			return {
				issues: createIssues("array", "issue.invalidArrayLength", {
					expected: 1,
					received: 0,
				}) as unknown as ArrayDecodeIssues<
					U,
					Issue<
						"array",
						"issue.invalidArrayLength",
						{ expected: 1; received: number }
					>
				>,
				ok: false,
			};
		}

		return decodeArrayFunc(decoder)(value) as Awaitable<
			Result<
				OneOrMoreDecodeResponse<U>,
				ArrayDecodeIssues<
					U,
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
				>
			>
		>;
	};

/**
 * Creates a decoder that accepts a single literal value.
 * @param {T} expected - The literal value to accept.
 * @returns {DecodeFunction<T, Issues< Issue<"literal", "issue.unexpectedType", { expected: LiteralTypeKey<T>; received: TypeKeys }> | Issue<"literal", "issue.unexpectedValue", { expected: T; received: Primitive }>>>} A decoder that accepts the given literal value.
 */
const decodeLiteralFunc =
	<T extends Primitive>(
		expected: T,
	): DecodeFunction<
		T,
		Issues<
			| Issue<
					"literal",
					"issue.unexpectedType",
					{ expected: LiteralTypeKey<T>; received: TypeKeys }
			  >
			| Issue<
					"literal",
					"issue.unexpectedValue",
					{ expected: T; received: Primitive }
			  >
		>
	> =>
	(value) => {
		if (value === expected) return { ok: true, value: value as T };

		if (typeof value !== typeof expected) {
			return {
				issues: createIssues("literal", "issue.unexpectedType", {
					expected: typeOf(expected) as LiteralTypeKey<T>,
					received: typeOf(value),
				}),
				ok: false,
			};
		}

		return {
			issues: createIssues("literal", "issue.unexpectedValue", {
				expected,
				received: value as Primitive,
			}),
			ok: false,
		};
	};

/**
 * Helper function to decode a field.
 * @template T - The type of the value.
 * @template {IDecoder<T>} U - The decoder to use.
 * @template K - The type of the key.
 * @param {K} key - The key of the field.
 * @param {IDecoder<T>} decoder - The decoder to use.
 * @returns {DecodeFunction<T, FieldDecodeIssues<K, U, Issue<"field", "issue.invalidObjectField", { key: K }> | Issue<"field", "issue.unexpectedType", { expected: "type.object"; received: TypeKeys }>>>} A decoder that decodes a field.
 */
const decodeFieldFunc = <
	T,
	U extends IDecoder<any, T, any, any> = IDecoder<T>,
	K extends string = string,
>(
	key: K,
	decoder: U,
): DecodeFunction<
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
	>
> => {
	return (value) => {
		if (!isRecord(value))
			return {
				issues: createIssues("field", "issue.unexpectedType", {
					expected: "type.object",
					received: typeOf(value),
				}) as FieldDecodeIssues<
					U,
					Issue<
						"field",
						"issue.unexpectedType",
						{ expected: "type.object"; received: TypeKeys }
					>,
					K
				>,
				ok: false,
			};

		return decoder
			.catch((issue) => {
				return {
					issues: createIssues(
						"field",
						"issue.invalidObjectField",
						{ key },
						{ [key]: issue },
					),
					ok: false,
				};
			})
			.decodeValue(value[key]) as Awaitable<
			Result<
				FieldDecodeResponse<U>,
				FieldDecodeIssues<
					U,
					Issue<
						"field",
						"issue.unexpectedType",
						{ expected: "type.object"; received: TypeKeys }
					>,
					K
				>
			>
		>;
	};
};

const decodeIndexFunc = <
	T,
	U extends IDecoder<any, T, any, any> = IDecoder<T>,
	N extends number = number,
>(
	index: N,
	decoder: U,
): DecodeFunction<
	IndexDecodeResponse<U>,
	IndexDecodeIssues<
		U,
		| Issue<"index", "issue.invalidArrayIndex", { index: N }>
		| Issue<
				"index",
				"issue.unexpectedType",
				{ expected: "type.array"; received: TypeKeys }
		  >,
		N
	>
> => {
	return (value) => {
		if (!Array.isArray(value))
			return {
				issues: createIssues("index", "issue.unexpectedType", {
					expected: "type.array",
					received: typeOf(value),
				}) as IndexDecodeIssues<
					U,
					Issue<
						"index",
						"issue.unexpectedType",
						{ expected: "type.array"; received: TypeKeys }
					>,
					N
				>,
				ok: false,
			};

		return decoder
			.catch((issue) => {
				return {
					issues: createIssues(
						"index",
						"issue.invalidArrayIndex",
						{ index },
						{ [index]: issue },
					),
					ok: false,
				};
			})
			.decodeValue(value[index]) as Awaitable<
			Result<
				IndexDecodeResponse<U>,
				IndexDecodeIssues<
					U,
					Issue<"index", "issue.invalidArrayIndex", { index: N }>,
					N
				>
			>
		>;
	};
};

/**
 * Helper function to decode a lazy decoder.
 * @template Out - The decoded value.
 * @template {Issues} I The type of the issues.
 * @param {() => Awaitable<IDecoder<unknown, Out, I>>} lazyFunc - The lazy function to decode the value.
 * @returns {Awaitable<Result<Out, I>>} The decoded value or an error with issues.
 */
const decodeLazyFunc = <Out, I extends CodecIssue = Issues>(
	lazyFunc: () => Awaitable<IDecoder<unknown, Out, I>>,
): DecodeFunction<Out, AsIssues<I>> => {
	return (value) =>
		mapAwaitable(lazyFunc(), (decoder) =>
			decoder.decodeValue(value),
		) as Awaitable<Result<Out, AsIssues<I>>>;
};

/**
 * Helper function to decode a map.
 * @template T - The type of the map value.
 * @template {IDecoder<unknown>} U - The type of the decoders.
 * @param {MapDecodeFunction<T, U>} mapFunc - The function to map the decoded value.
 * @param {...IDecoder<unknown>} decoders - The decoders to decode the value.
 * @returns {DecodeFunction<MapDecodeResponse<MapDecodeFunction<T, U>>, MapDecodeIssues<U>>} A decoder that decodes a map.
 */
const decodeMapFunc =
	<T, U extends Array<IDecoder<unknown>> = Array<IDecoder<unknown>>>(
		mapFunc: MapDecodeFunction<T, U>,
		...decoders: U
	): DecodeFunction<
		MapDecodeResponse<MapDecodeFunction<T, U>>,
		MapDecodeIssues<U>
	> =>
	(value) => {
		const results = decoders.map((decoder) => decoder.decodeValue(value));

		return mapAwaitable(allAwaitable(results), (resolvedResults) => {
			const failed = resolvedResults.find((r) => !r.ok);
			if (failed) return failed as Err<MapDecodeIssues<U>>;

			const entries = resolvedResults.map(({ value }) => value);
			return {
				ok: true,
				value: mapFunc(...(entries as MapDecodeFunctionParams<U>)),
			} as Result<
				MapDecodeResponse<MapDecodeFunction<T, U>>,
				MapDecodeIssues<U>
			>;
		});
	};

/**
 * Helper function to decode an object.
 * @template T - The type of the object.
 * @template {ObjectDecoders<T>} U - The type of the decoders.
 * @param {Array<[string, Result<unknown, Issues>]>} results - The results of the decoders.
 * @returns {ObjectDecodeResponse<U> | { issues: ObjectDecodeIssues<U, Issue<"object", "issue.invalidObject", undefined>>; ok: false; }} The decoded value or an error.
 */
const decodeObjectHelper = <
	T extends Record<string, unknown>,
	U extends ObjectDecoders<T>,
>(
	results: Array<[string, Result<unknown, Issues>]>,
): Result<
	ObjectDecodeResponse<U>,
	ObjectDecodeIssues<U, Issue<"object", "issue.invalidObject", undefined>>
> => {
	const issues = results.filter(([_, result]) => !result.ok);

	if (issues.length > 0) {
		return {
			issues: createIssues(
				"object",
				"issue.invalidObject",
				undefined,
				Object.fromEntries(issues.map(([key, result]) => [key, result.issues])),
			) as ObjectDecodeIssues<
				U,
				Issue<"object", "issue.invalidObject", undefined>
			>,
			ok: false,
		};
	}

	return {
		ok: true,
		value: Object.fromEntries(
			results.reduce<Array<[string, unknown]>>((accumulator, [key, result]) => {
				// remove undefined values, keep null values
				if (typeof result.value === "undefined") return accumulator;

				accumulator.push([key, result.value]);

				return accumulator;
			}, []),
		) as ObjectDecodeResponse<U>,
	};
};

/**
 * Creates a decoder that decodes an object asynchronously.
 * @template T - The type of the object.
 * @template {ObjectDecoders<T>} U - The type of the decoders.
 * @param {U} decoders - The decoders for the object properties.
 * @returns {DecodeFunction<ObjectDecodeResponse<U>, ObjectDecodeIssues<U, Issue<"object", "issue.invalidObject", undefined> | Issue<"object", "issue.unexpectedType", { expected: "type.object"; received: TypeKeys }>>>} A decoder that decodes an object.
 */
const decodeObjectFunc =
	<T extends Record<string, unknown>, U extends ObjectDecoders<T>>(
		decoders: U,
	): DecodeFunction<
		ObjectDecodeResponse<U>,
		ObjectDecodeIssues<
			U,
			| Issue<"object", "issue.invalidObject", undefined>
			| Issue<
					"object",
					"issue.unexpectedType",
					{ expected: "type.object"; received: TypeKeys }
			  >
		>
	> =>
	(value) => {
		if (!isRecord(value))
			return {
				issues: createIssues("object", "issue.unexpectedType", {
					expected: "type.object",
					received: typeOf(value),
				}) as ObjectDecodeIssues<
					U,
					Issue<
						"object",
						"issue.unexpectedType",
						{ expected: "type.object"; received: TypeKeys }
					>
				>,
				ok: false,
			};

		const results = Object.entries(decoders).map<
			[string, Awaitable<Result<unknown, Issues>>]
		>(([key, decoder]: [string, IDecoder<U[keyof U]>]) => {
			return [key, decoder.decodeValue(value[key])];
		});

		return mapAwaitable(resolveAwaitablePairs(results), (resolved) =>
			decodeObjectHelper(resolved),
		);
	};

/**
 * Helper function to decode a record.
 * @template {IDecoder<unknown, Awaitable<PropertyKey>>} K - The decoder to use for keys.
 * @template {IDecoder<unknown>} V - The decoder to use for values.
 * @param {Array<[string, Result<unknown, Issues>, Result<unknown, Issues>]>} results - The key and value decode results.
 * @returns {Result<RecordDecodeResponse<K, V>, RecordDecodeIssues<K, V, Issue<"record", "issue.invalidRecord", undefined> | Issue<"record", "issue.invalidRecordKey", { key: string }>>>} The result of the record decoder.
 */
const decodeRecordHelper = <
	K extends IDecoder<unknown, Awaitable<PropertyKey>>,
	V extends IDecoder<unknown>,
>(
	results: Array<[string, Result<unknown, Issues>, Result<unknown, Issues>]>,
): Result<
	RecordDecodeResponse<K, V>,
	RecordDecodeIssues<
		K,
		V,
		| Issue<"record", "issue.invalidRecord", undefined>
		| Issue<"record", "issue.invalidRecordKey", { key: string }>
	>
> => {
	const issues = results.reduce<Array<[string, Issues]>>(
		(accumulator, [originalKey, keyResult, valueResult]) => {
			// Invalid keys are not valid issue paths (`RecordDecodeIssues` is
			// indexed by decoded keys), so skip nesting under them.
			if (!keyResult.ok) return accumulator;

			if (!valueResult.ok) accumulator.push([originalKey, valueResult.issues]);

			return accumulator;
		},
		[],
	);

	const invalidKey = results.find(([, keyResult]) => !keyResult.ok)?.[0];

	if (invalidKey !== undefined && issues.length === 0) {
		return {
			issues: createIssues("record", "issue.invalidRecordKey", {
				key: invalidKey,
			}) as RecordDecodeIssues<
				K,
				V,
				Issue<"record", "issue.invalidRecordKey", { key: string }>
			>,
			ok: false,
		};
	}

	if (issues.length > 0) {
		return {
			issues: createIssues(
				"record",
				"issue.invalidRecord",
				undefined,
				Object.fromEntries(issues),
			) as RecordDecodeIssues<
				K,
				V,
				Issue<"record", "issue.invalidRecord", undefined>
			>,
			ok: false,
		};
	}

	return {
		ok: true,
		value: Object.fromEntries(
			results.reduce<Array<[PropertyKey, unknown]>>(
				(accumulator, [_originalKey, keyResult, valueResult]) => {
					// remove undefined keys and values, keep null values
					if (typeof keyResult.value === "undefined") return accumulator;
					if (typeof valueResult.value === "undefined") return accumulator;

					accumulator.push([keyResult.value as PropertyKey, valueResult.value]);

					return accumulator;
				},
				[],
			),
		) as RecordDecodeResponse<K, V>,
	};
};

/**
 * Creates a decoder that decodes a record.
 * @template {IDecoder<unknown, Awaitable<PropertyKey>>} K - The decoder to use for keys.
 * @template {IDecoder<unknown>} V - The decoder to use for values.
 * @param {K} keyDecoder - The decoder to use for keys.
 * @param {V} valueDecoder - The decoder to use for values.
 * @returns {DecodeFunction<RecordDecodeResponse<K, V>, RecordDecodeIssues<K, V, Issue<"record", "issue.invalidRecord", undefined> | Issue<"record", "issue.invalidRecordKey", { key: string }> | Issue<"record", "issue.unexpectedType", { expected: "type.object"; received: TypeKeys }>>>} A decoder that decodes a record.
 */
const decodeRecordFunc =
	<
		K extends IDecoder<unknown, Awaitable<PropertyKey>>,
		V extends IDecoder<unknown>,
	>(
		keyDecoder: K,
		valueDecoder: V,
	): DecodeFunction<
		RecordDecodeResponse<K, V>,
		RecordDecodeIssues<
			K,
			V,
			| Issue<"record", "issue.invalidRecord", undefined>
			| Issue<"record", "issue.invalidRecordKey", { key: string }>
			| Issue<
					"record",
					"issue.unexpectedType",
					{ expected: "type.object"; received: TypeKeys }
			  >
		>
	> =>
	(value) => {
		if (!isRecord(value))
			return {
				issues: createIssues("record", "issue.unexpectedType", {
					expected: "type.object",
					received: typeOf(value),
				}) as RecordDecodeIssues<
					K,
					V,
					Issue<
						"record",
						"issue.unexpectedType",
						{ expected: "type.object"; received: TypeKeys }
					>
				>,
				ok: false,
			};

		const results = Object.entries(value).map((entry) => {
			const [originalKey, originalValue] = entry;

			return mapAwaitable(
				allAwaitable([
					keyDecoder.decodeValue(originalKey),
					valueDecoder.decodeValue(originalValue),
				]),
				([keyResult, valueResult]) =>
					[originalKey, keyResult, valueResult] as [
						string,
						Result<unknown, Issues>,
						Result<unknown, Issues>,
					],
			);
		});

		return mapAwaitable(allAwaitable(results), (resolved) =>
			decodeRecordHelper<K, V>(resolved),
		);
	};

/**
 * Creates a decoder that always succeeds with the given value.
 * @param {T} value - The value to return.
 * @returns {DecodeFunction<T>} A decoder that always returns the given value.
 */
const decodeSucceedFunc =
	<T>(value: T): DecodeFunction<T> =>
	() => {
		return { ok: true, value };
	};

/**
 * Helper function to decode a tuple.
 * @template T - The type of the tuple.
 * @template U - The type of the decoders.
 * @param {Array<[number, Result<unknown, Issues>]>} results - The results of the decoders.
 * @returns {Result<TupleDecodeResponse<U>, TupleDecodeIssues<U, Issue<"tuple:elements", "issue.invalidArrayElements", undefined>>>} The decoded value or an error.
 */
const decodeTupleHelper = <
	T extends unknown[],
	U extends Array<IDecoder<unknown>> | TupleDecoders<T>,
>(
	results: Array<[number, Result<unknown, Issues>]>,
): Result<
	TupleDecodeResponse<U>,
	TupleDecodeIssues<
		U,
		Issue<"tuple:elements", "issue.invalidArrayElements", undefined>
	>
> => {
	const issues = results.filter(([_, result]) => !result.ok);

	if (issues.length > 0) {
		return {
			issues: createIssues(
				"tuple:elements",
				"issue.invalidArrayElements",
				undefined,
				Object.fromEntries(
					issues.map(([i, result]) => [i, result.issues]) as Array<
						[number, Issues]
					>,
				),
			) as TupleDecodeIssues<
				U,
				Issue<"tuple:elements", "issue.invalidArrayElements", undefined>
			>,
			ok: false,
		};
	}

	return {
		ok: true,
		value: results.map(([_, result]) => result.value) as TupleDecodeResponse<U>,
	};
};

/**
 * Creates a decoder that decodes a tuple.
 * @template T - The type of the tuple.
 * @template U - The type of the decoders.
 * @param {U} decoders - The decoders for the tuple elements.
 * @returns {DecodeFunction<TupleDecodeResponse<U>, TupleDecodeIssues<U, Issue<"tuple:elements", "issue.invalidArrayElements", undefined> | Issue<"tuple:length", "issue.invalidArrayLength", { expected: number; received: number }> | Issue<"tuple:type", "issue.unexpectedType", { expected: "type.array"; received: TypeKeys }>>>} A decoder that decodes a tuple.
 */
const decodeTupleFunc =
	<T extends unknown[], U extends Array<IDecoder<unknown>> | TupleDecoders<T>>(
		decoders: U,
	): DecodeFunction<
		TupleDecodeResponse<U>,
		TupleDecodeIssues<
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
		>
	> =>
	(value) => {
		if (!Array.isArray(value))
			return {
				issues: createIssues("tuple", "issue.unexpectedType", {
					expected: "type.array",
					received: typeOf(value),
				}) as TupleDecodeIssues<
					U,
					Issue<
						"tuple:type",
						"issue.unexpectedType",
						{ expected: "type.array"; received: TypeKeys }
					>
				>,
				ok: false,
			};

		if (decoders.length !== value.length)
			return {
				issues: createIssues("tuple:length", "issue.invalidArrayLength", {
					expected: decoders.length,
					received: value.length,
				}) as TupleDecodeIssues<
					U,
					Issue<
						"tuple:length",
						"issue.invalidArrayLength",
						{ expected: number; received: number }
					>
				>,
				ok: false,
			};

		const results = decoders.map<[number, Awaitable<Result<unknown, Issues>>]>(
			(decoder: IDecoder<unknown>, i: number) => [
				i,
				decoder.decodeValue(value[i]),
			],
		);

		return mapAwaitable(resolveAwaitablePairs(results), (resolved) =>
			decodeTupleHelper(resolved),
		);
	};

const mergeUnionDecodeResult = (
	accumulator: { failed: Issues[]; ok: false },
	result: Result<unknown, Issues>,
): { failed: Issues[]; ok: false } | { ok: true; value: unknown } => {
	if (result.ok) return result;

	if (
		getIssueMessage(result.issues)?.type === "union" &&
		Array.isArray(result.issues)
	) {
		accumulator.failed.push(...result.issues);
	} else {
		accumulator.failed.push(result.issues);
	}

	return accumulator;
};

/**
 * Helper function to decode a union failure.
 * @template T - The type of the union.
 * @template U - The type of the decoders.
 * @param {Issues[]} issues - The issues from each decoder.
 * @returns {Result<UnionDecodeResponse<U>, UnionDecodeIssues<U, Issue<"union", "issue.invalidUnion", undefined>>>} The error result.
 */
const decodeUnionHelper = <U extends Array<IDecoder<unknown>>>(
	issues: Issues[],
): Result<
	UnionDecodeResponse<U>,
	UnionDecodeIssues<U, Issue<"union", "issue.invalidUnion", undefined>>
> => {
	return {
		issues: createIssues(
			"union",
			"issue.invalidUnion",
			undefined,
			issues,
		) as unknown as UnionDecodeIssues<
			U,
			Issue<"union", "issue.invalidUnion", undefined>
		>,
		ok: false,
	};
};

/**
 * Creates a decoder that decodes a union.
 * @template T - The type of the union.
 * @template U - The type of the decoders.
 * @param {U} decoders - The decoders for the union.
 * @returns {DecodeFunction<UnionDecodeResponse<U>, UnionDecodeIssues<U>>} A decoder that decodes a union.
 * @returns
 */
const decodeUnionFunc =
	<U extends Array<IDecoder<unknown>>>(
		decoders: U,
	): DecodeFunction<
		UnionDecodeResponse<U>,
		UnionDecodeIssues<U, Issue<"union", "issue.invalidUnion", undefined>>
	> =>
	(value) => {
		const results = (decoders as Array<IDecoder<unknown>>).reduce<
			Awaitable<{ failed: Issues[]; ok: false } | { ok: true; value: unknown }>
		>(
			(accumulator, decoder) =>
				flatMapAwaitable(accumulator, (accumulator) => {
					if (accumulator.ok) return accumulator;

					return mapAwaitable(decoder.decodeValue(value), (result) =>
						mergeUnionDecodeResult(accumulator, result),
					);
				}),
			{ failed: [], ok: false },
		);

		return mapAwaitable(results, (results) => {
			if (results.ok)
				return results as Result<
					UnionDecodeResponse<U>,
					UnionDecodeIssues<U, Issue<"union", "issue.invalidUnion", undefined>>
				>;

			return decodeUnionHelper<U>(results.failed);
		});
	};

/**
 * Creates a decoder that decodes an array.
 * @template T - The type of the array elements.
 * @param {IDecoder<T>} decoder - The decoder to use.
 * @returns {IDecoder<Array<T>, Array<T>, ArrayDecodeIssues<U, Issue<"array", "issue.invalidArrayElements", undefined> | Issue<"array", "issue.unexpectedType", { expected: "type.array"; received: TypeKeys }>>>} A decoder that decodes an array.
 */
// Above the same-type overload. `IDecoder<Promise<T>>` would otherwise
// become `Promise<T>[]`. A generic primitive does not extend
// `Promise<unknown>`, so that call uses a later overload.
export function array<
	U extends IDecoder<any, Promise<unknown>, CodecIssue, boolean>,
>(
	decoder: U,
): IDecoder<
	Promise<Array<Awaited<DecoderOutputOf<U>>>>,
	Promise<Array<Awaited<DecoderOutputOf<U>>>>,
	ArrayDecodeIssues<
		U,
		| Issue<"array", "issue.invalidArrayElements", undefined>
		| Issue<
				"array",
				"issue.unexpectedType",
				{ expected: "type.array"; received: TypeKeys }
		  >
	>,
	SchemaAsyncOf<U>
>;
// `D` comes from the argument. Default issues stay here; `.catch` is `never`
// and falls through. `IDecoder<T, T>` would pin an explicit `array<T>` to
// `IssuesFor<T>` and reject that decoder.
export function array<
	T,
	D extends IDecoder<unknown, unknown, CodecIssue, false>,
>(
	decoder: [DecoderInput<D>, DecoderOutputOf<D>] extends [T, T]
		? D & DefaultSyncDecoder<D>
		: never,
): IDecoder<Array<T>>;
export function array<
	D extends IDecoder<unknown, unknown, CodecIssue, boolean>,
>(
	decoder: D & DefaultIssueDecoder<D>,
): IDecoder<Array<DecoderInput<D>>, Array<DecoderOutputOf<D>>>;
// Sync element, including a generic primitive. `ArrayDecodeResponse` would
// leave `[T] extends [Awaited<T>] ? T[] : Promise<...>` open, which is not `T[]`.
export function array<
	U extends IDecoder<unknown, unknown, CodecIssue, boolean>,
>(
	decoder: U,
): IDecoder<
	Array<DecoderInput<U>>,
	Array<DecoderOutputOf<U>>,
	ArrayDecodeIssues<
		U,
		| Issue<"array", "issue.invalidArrayElements", undefined>
		| Issue<
				"array",
				"issue.unexpectedType",
				{ expected: "type.array"; received: TypeKeys }
		  >
	>,
	SchemaAsyncOf<U>
>;
// Wide default: an explicit `array<T>` otherwise fills `U` with `IDecoder<T>`
// and rejects issues replaced by `.catch`.
export function array<
	T,
	U extends IDecoder<any, T, any, any> = IDecoder<any, T, any, any>,
>(
	decoder: U,
): IDecoder<
	Array<T>,
	Array<T>,
	ArrayDecodeIssues<
		U,
		| Issue<"array", "issue.invalidArrayElements", undefined>
		| Issue<
				"array",
				"issue.unexpectedType",
				{ expected: "type.array"; received: TypeKeys }
		  >
	>,
	SchemaAsyncOf<U>
>;
export function array(decoder: IDecoder<any, any, any, any>) {
	return new Codec(
		decodeArrayFunc(decoder as never),
		undefined,
		arraySchemaDescriptor(decoder),
		isDecoderAsync(decoder),
	) as any;
}

/**
 * Create a decoder that decodes a nested field.
 *
 * `at(["person", "name"], string())` is equivalent to
 * `field("person", field("name", string()))`.
 *
 * @template T - The type of the value.
 * @template {IDecoder<T>} U - The decoder to use.
 * @template {readonly string[]} K - The nested field names.
 * @param {K} keys - The nested field names.
 * @param {IDecoder<T>} decoder - The decoder to use.
 * @returns {AtDecoder<U, K>} A decoder that decodes a nested field.
 */
export function at<
	T,
	U extends IDecoder<any, T, any, any> = IDecoder<T>,
	const K extends readonly string[] = readonly string[],
>(keys: K, decoder: U): AtDecoder<U, K> {
	return keys.reduceRight(
		(acc: IDecoder<unknown, unknown, CodecIssue, boolean>, key) =>
			field(key, acc),
		decoder,
	) as AtDecoder<U, K>;
}

/**
 * A decoder for booleans.
 * @returns {IDecoder<boolean, boolean, Issue<"boolean", "issue.unexpectedType", { expected: "type.boolean"; received: TypeKeys }>>}
 */
export function boolean(): IDecoder<
	boolean,
	boolean,
	Issue<
		"boolean",
		"issue.unexpectedType",
		{ expected: "type.boolean"; received: TypeKeys }
	>
> {
	return booleanDecoder;
}

/**
 * Create a decoder that always fails with the given message.
 * @template {IssueMessageKeys | string} T - The message.
 * @param {T} message - The issue message. A built-in key such as `"issue.failedToDecode"` is formatted; any other string is used as written.
 * @returns {IDecoder<never, never, Issue<"failed", T, never>>} A decoder that always fails with the given message.
 */
export function failed<T extends IssueMessageKeys | (string & {})>(
	message: T,
): IDecoder<never, never, Issue<"failed", T, never>>;
/**
 * Create a decoder that always fails with `"issue.failedToDecode"`.
 * @returns {IDecoder<never, never, Issue<"failed", "issue.failedToDecode", never>>} A decoder that always fails with `"issue.failedToDecode"`.
 */
export function failed(): IDecoder<
	never,
	never,
	Issue<"failed", "issue.failedToDecode", never>
>;
/**
 * Create a decoder that always fails with the given message.
 * @template {IssueMessageKeys | string} [T="issue.failedToDecode"] - The message.
 * @param {T} [message="issue.failedToDecode"] - The issue message. Defaults to `"issue.failedToDecode"`.
 * @returns {IDecoder<never, never, Issue<"failed", T, never>>} A decoder that always fails with the given message.
 */
export function failed<
	T extends IssueMessageKeys | (string & {}) = "issue.failedToDecode",
>(message?: T): IDecoder<never, never, Issue<"failed", T, never>> {
	if (message == null)
		return failedDecoder as IDecoder<
			never,
			never,
			Issue<"failed", T, never>,
			false
		>;

	return new Codec<never, Issue<"failed", T, never>, false>(
		decodeFailedFunc(message),
		undefined,
		staticSchemaDescriptor(neverSchema),
		false,
	);
}

/**
 * Create a decoder that decodes a field.
 * @template T - The type of the value.
 * @template {IDecoder<T>} U - The decoder to use.
 * @param {string} key - The name of the field.
 * @param {IDecoder<T>} decoder - The decoder to use.
 * @returns {IDecoder<T, T, FieldDecodeIssues<U, Issue<"field", "issue.invalidObjectField", { key: string }> | Issue<"field", "issue.unexpectedType", { expected: "type.object"; received: TypeKeys }>>>} A decoder that decodes a field.
 */
export function field<
	T,
	U extends IDecoder<any, T, any, any> = IDecoder<T>,
	K extends string = string,
>(
	key: K,
	decoder: U,
): IDecoder<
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
> {
	return new Codec<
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
	>(
		decodeFieldFunc(key, decoder),
		undefined,
		fieldSchemaDescriptor(key, decoder),
		isDecoderAsync(decoder),
	);
}

/**
 * Creates a decoder that decodes an index.
 * @template T - The type of the value.
 * @template {IDecoder<T>} U - The decoder to use.
 * @param {number} index - The index to decode.
 * @param {IDecoder<T>} decoder - The decoder to use.
 * @returns {IDecoder<T, T, IndexDecodeIssues<U, Issue<"index", "issue.invalidArrayIndex", { index: N }> | Issue<"index", "issue.unexpectedType", { expected: "type.array"; received: TypeKeys }>, N>>} A decoder that decodes an index.
 */
export function index<
	T,
	U extends IDecoder<any, T, any, any> = IDecoder<T>,
	N extends number = number,
>(
	index: N,
	decoder: U,
): IDecoder<
	IndexDecodeResponse<U>,
	IndexDecodeResponse<U>,
	IndexDecodeIssues<
		U,
		| Issue<"index", "issue.invalidArrayIndex", { index: N }>
		| Issue<
				"index",
				"issue.unexpectedType",
				{ expected: "type.array"; received: TypeKeys }
		  >,
		N
	>,
	SchemaAsyncOf<U>
> {
	return new Codec<
		IndexDecodeResponse<U>,
		IndexDecodeIssues<
			U,
			| Issue<"index", "issue.invalidArrayIndex", { index: N }>
			| Issue<
					"index",
					"issue.unexpectedType",
					{ expected: "type.array"; received: TypeKeys }
			  >,
			N
		>,
		SchemaAsyncOf<U>
	>(
		decodeIndexFunc(index, decoder),
		undefined,
		indexSchemaDescriptor(index, decoder),
		isDecoderAsync(decoder),
	);
}

/**
 * A decoder for integers.
 *
 * @returns {IDecoder<number, number, Issue<"integer", "issue.unexpectedType", { expected: "type.integer" | "type.number"; received: TypeKeys }>>} A decoder for integers.
 */
export function int(): IDecoder<
	number,
	number,
	Issue<
		"integer",
		"issue.unexpectedType",
		{ expected: "type.integer" | "type.number"; received: TypeKeys }
	>
> {
	return integerDecoder;
}

/**
 * Create a decoder that lazily decodes the value.
 * @template In The input of the decoder.
 * @template Out The output of the decoder.
 * @template {Issues} I The type of the issues.
 * @param {() => IDecoder<In, Out, I>} lazyFunc The function to lazily decode the value.
 * @returns {IDecoder<In, Out, I>} A decoder that lazily decodes the value.
 */
export function lazy<In, Out, I extends CodecIssue = Issues>(
	lazyFunc: () => IDecoder<In, Out, I>,
): IDecoder<In, Out, I, SchemaAsyncOf<IDecoder<In, Out, I>>>;
/**
 * Create a decoder that lazily decodes the value.
 * @template In The input of the decoder.
 * @template Out The output of the decoder.
 * @template {Issues} I The type of the issues.
 * @param {() => Promise<IDecoder<In, Out, I>>} lazyFunc The function to lazily decode the value.
 * @returns {IDecoder<In, Promise<Out>, I>} A decoder that lazily decodes the value.
 */
export function lazy<In, Out, I extends CodecIssue = Issues>(
	lazyFunc: () => Promise<IDecoder<In, Out, I>>,
): IDecoder<In, Promise<Out>, I, true>;
/**
 * Create a decoder that lazily decodes the value.
 * @template In The input of the decoder.
 * @template Out The output of the decoder.
 * @template {Issues} I The type of the issues.
 * @param {() => Awaitable<IDecoder<In, Out, I>>} lazyFunc The function to lazily decode the value.
 * @returns {IDecoder<In, Out, I>} A decoder that lazily decodes the value.
 */
export function lazy<In, Out, I extends CodecIssue = Issues>(
	lazyFunc: () => Awaitable<IDecoder<In, Out, I>>,
): IDecoder<In, Out, I, SchemaAsyncOf<IDecoder<In, Out, I>> | true> {
	return new Codec<Out, I, false, In>(
		decodeLazyFunc(lazyFunc),
		undefined,
		lazySchemaDescriptor(lazyFunc),
		returnsPromise(lazyFunc as (value: never) => unknown),
	) as IDecoder<In, Out, I, SchemaAsyncOf<IDecoder<In, Out, I>> | true>;
}

/**
 * A decoder that accepts a single literal value.
 *
 * @template {Primitive} T The type of the value.
 * @param {T} expected The literal value to accept.
 * @returns {IDecoder<T, T, Issue<"literal", "issue.unexpectedType", { expected: LiteralTypeKey<T>; received: TypeKeys }> | Issue<"literal", "issue.unexpectedValue", { expected: T; received: Primitive }>>} A decoder that accepts the given literal value.
 */
export function literal<T extends Primitive>(
	expected: T,
): IDecoder<
	T,
	T,
	| Issue<
			"literal",
			"issue.unexpectedType",
			{ expected: LiteralTypeKey<T>; received: TypeKeys }
	  >
	| Issue<
			"literal",
			"issue.unexpectedValue",
			{ expected: T; received: Primitive }
	  >
>;
export function literal<T extends PropertyKey>(expected: T): IDecoder<T>;
export function literal(expected: Primitive | PropertyKey) {
	return new Codec(
		decodeLiteralFunc(expected as Primitive),
		undefined,
		staticSchemaDescriptor(literalSchema(expected as Primitive)),
	) as any;
}

export function map<T, D extends IDecoder<T, T>>(
	mapFunc: (value: T) => T,
	decoder: D & DefaultSyncDecoder<D>,
): IDecoder<T>;
export function map<D extends IDecoder<unknown, unknown, CodecIssue, boolean>>(
	mapFunc: (value: DecoderOutputOf<D>) => DecoderOutputOf<D>,
	decoder: D & DefaultIssueDecoder<D>,
): IDecoder<DecoderInput<D>, DecoderOutputOf<D>>;
export function map<
	T,
	D extends IDecoder<any, Promise<unknown>, CodecIssue, boolean>,
>(
	mapFunc: (value: Awaited<DecoderOutputOf<D>>) => T,
	decoder: D,
): IDecoder<DecoderInput<D>, Promise<T>, MapDecodeIssues<[D]>, true>;
export function map<
	T,
	D extends IDecoder<unknown, unknown, CodecIssue, boolean>,
>(
	mapFunc: (value: DecoderOutputOf<D>) => T,
	decoder: D,
): IDecoder<DecoderInput<D>, T, MapDecodeIssues<[D]>, SchemaAsyncOf<D>>;
export function map<
	T,
	U extends Array<IDecoder<unknown>> = Array<IDecoder<unknown>>,
>(
	mapFunc: MapDecodeFunction<T, U>,
	...decoders: U
): IDecoder<
	MapDecodeResponse<MapDecodeFunction<T, U>>,
	MapDecodeResponse<MapDecodeFunction<T, U>>,
	MapDecodeIssues<U>,
	TupleSchemaHasPromise<U> extends true ? true : false
>;
export function map(
	mapFunc: (...args: never[]) => unknown,
	...decoders: Array<IDecoder<any, any, any, any>>
) {
	return new Codec(
		decodeMapFunc(mapFunc as never, ...(decoders as never[])),
		undefined,
		mapSchemaDescriptor(decoders as never),
		anyDecoderAsync(decoders as never) ||
			returnsPromise(mapFunc as unknown as (value: never) => unknown),
	) as any;
}

/**
 * Create a decoder that makes a decoder nullable.
 *
 * @template T The type of the value.
 * @template {IssuesOfType<TypeOf<T>>} I The type of the issues.
 * @param {IDecoder<any, T, I, SchemaAsync>} decoder The decoder to make nullable.
 * @returns {IDecoder<NullableDecodeResponse<T>, NullableDecodeResponse<T>, I>} A decoder that accepts either the original value or null.
 */
export function nullable<
	D extends IDecoder<unknown, unknown, CodecIssue, boolean>,
>(
	decoder: D & DefaultIssueDecoder<D>,
): IDecoder<DecoderInput<D> | null, DecoderOutputOf<D> | null>;
export function nullable<
	D extends IDecoder<any, Promise<unknown>, CodecIssue, boolean>,
>(
	decoder: D,
): IDecoder<
	DecoderInput<D> | null,
	Promise<Awaited<DecoderOutputOf<D>> | null>,
	D extends IDecoder<any, any, infer I, any> ? I : never,
	SchemaAsyncOf<D>
>;
export function nullable<
	D extends IDecoder<unknown, unknown, CodecIssue, boolean>,
>(
	decoder: D,
): IDecoder<
	DecoderInput<D> | null,
	DecoderOutputOf<D> | null,
	D extends IDecoder<any, any, infer I, any> ? I : never,
	SchemaAsyncOf<D>
>;
export function nullable<
	T,
	I extends CodecIssue = Issues,
	SchemaAsync extends boolean = false,
>(
	decoder: IDecoder<any, T, I, SchemaAsync>,
): IDecoder<
	NullableDecodeResponse<T>,
	NullableDecodeResponse<T>,
	I,
	SchemaAsync
>;
export function nullable<
	T,
	I extends CodecIssue = Issues,
	SchemaAsync extends boolean = false,
>(decoder: IDecoder<any, T, I, SchemaAsync>) {
	return new Codec<NullableDecodeResponse<T>, I, SchemaAsync>(
		(value) => {
			if (value === null)
				return { ok: true, value: null } as Result<
					NullableDecodeResponse<T>,
					AsIssues<I>
				>;

			return decoder.decodeValue(value) as Awaitable<
				Result<NullableDecodeResponse<T>, AsIssues<I>>
			>;
		},
		undefined,
		nullableSchemaDescriptor(decoder),
		isDecoderAsync(decoder),
	) as any;
}

/**
 * A decoder for numbers.
 *
 * @returns {IDecoder<number, number, Issue<"number", "issue.unexpectedType", { expected: "type.number"; received: TypeKeys }>>} A decoder for numbers.
 */
export function number(): IDecoder<
	number,
	number,
	Issue<
		"number",
		"issue.unexpectedType",
		{ expected: "type.number"; received: TypeKeys }
	>
> {
	return numberDecoder;
}

const asDecoder = <D>(decoder: unknown): D => decoder as D;

type DecoderOutputOf<D> =
	D extends IDecoder<any, infer Out, any, any> ? Out : never;

type DecoderWithOutput<
	D extends IDecoder<unknown, unknown, CodecIssue, boolean>,
	Out,
> = [DecoderOutputOf<D>] extends [Out] ? D : IDecoder<DecoderInput<D>, Out>;

type DefaultIssueDecoder<D> =
	D extends IDecoder<any, infer Out, infer I, infer SchemaAsync>
		? [I, IssuesFor<Out>, SchemaAsync] extends [IssuesFor<Out>, I, false]
			? D
			: never
		: never;

type DefaultIssueKey<U> = {
	[K in keyof U]: [DefaultIssueDecoder<U[K]>] extends [never] ? never : K;
}[keyof U];

type DefaultSyncDecoder<D> =
	D extends IDecoder<infer In, infer Out, infer I, infer SchemaAsync>
		? [In, Out, I, IssuesFor<Out>, SchemaAsync] extends [
				Out,
				In,
				IssuesFor<Out>,
				I,
				false,
			]
			? D
			: never
		: never;

// `decodeValue` and `~standard` only. A full `Decoder` is invariant in its
// issue tree, so a nested object is not a `Decoder<..., CodecIssue>`.
// A generic field leaves the sync/async check open, so the result may be a
// promise or a result.
type ObjectFieldDecoder<In, Out> = {
	readonly "~standard": {
		readonly types?: {
			readonly input: In;
			readonly output: Resolved<Out>;
		};
	};
	decodeValue: (value: unknown) => DecodeResult<Out, any> | Promise<unknown>;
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
	[K in keyof In]-?: ObjectFieldDecoder<In[K], Out[K & keyof Out]>;
};

type OptionalDefined<In> = Exclude<In, null | undefined>;

type OptionalIssues<D> = D extends IDecoder<any, any, infer I, any> ? I : never;

type OptionalWithOutput<
	D extends IDecoder<unknown, unknown, CodecIssue, boolean>,
	Out,
> = [DecoderOutputOf<D>] extends [Out]
	? D
	: IDecoder<DecoderInput<D>, Out, CodecIssue, boolean>;
type SyncTupleDecoders<T extends readonly unknown[]> = T extends readonly [
	infer Head,
	...infer Tail,
]
	? Tail extends readonly unknown[]
		? [IDecoder<any, Head, CodecIssue, boolean>, ...SyncTupleDecoders<Tail>]
		: []
	: [];
type TupleContainerIssues =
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
	  >;
/**
 * Decode an object whose input and output are both `T`.
 * `object<T>(decoders)` selects this overload. Each field decoder is checked by output only.
 *
 * @template {Record<string, unknown>} [T=never] Object type. Without `T`, this overload does not match.
 * @param decoders Field decoders. The decoder for key `K` must output `T[K]`.
 * @returns {IDecoder<NoInfer<T>>}
 */
export function object<T extends Record<string, unknown> = never>(
	decoders: [T] extends [never]
		? never
		: T extends { [K in keyof T]-?: T[K] }
			? { [K in keyof T]-?: IDecoder<any, NoInfer<T[K]>, CodecIssue, boolean> }
			: never,
): IDecoder<NoInfer<T>>;
/**
 * Decode an object from sync field decoders whose input, output, and issues already match.
 * Every key of the result is required.
 *
 * @template {Record<string, IDecoder<unknown, unknown, CodecIssue, boolean>>} U Field decoders.
 * @param decoders Sync field decoders with default issues.
 * @returns {IDecoder<{ [K in keyof U]-?: DecoderOutputOf<U[K]> }>}
 */
export function object<
	U extends Record<string, IDecoder<unknown, unknown, CodecIssue, boolean>>,
>(decoders: { [K in keyof U]: U[K] & DefaultSyncDecoder<U[K]> }): IDecoder<{
	[K in keyof U]-?: DecoderOutputOf<U[K]>;
}>;
/**
 * Decode an object from field decoders with default issues.
 * Input and output may differ. Every key of the result is required.
 *
 * @template {Record<string, IDecoder<unknown, unknown, CodecIssue, boolean>>} U Field decoders.
 * @param decoders Field decoders with default issues.
 * @returns {IDecoder<{ [K in keyof U]-?: DecoderInput<U[K]> }, { [K in keyof U]-?: DecoderOutputOf<U[K]> }>}
 */
export function object<
	U extends Record<string, IDecoder<unknown, unknown, CodecIssue, boolean>>,
>(decoders: { [K in keyof U]: U[K] & DefaultIssueDecoder<U[K]> }): IDecoder<
	{ [K in keyof U]-?: DecoderInput<U[K]> },
	{ [K in keyof U]-?: DecoderOutputOf<U[K]> }
>;
/**
 * Decode an object, keeping each key's optional modifier.
 * Matches when at least one field decoder has default issues.
 *
 * @template {Record<string, IDecoder<unknown, unknown, CodecIssue, boolean>>} U Field decoders.
 * @param {U} decoders Field decoders, including at least one with default issues.
 * @returns {IDecoder<{ [K in keyof U]: DecoderInput<U[K]> }, { [K in keyof U]: DecoderOutputOf<U[K]> }>}
 */
export function object<
	U extends Record<string, IDecoder<unknown, unknown, CodecIssue, boolean>>,
>(
	decoders: [DefaultIssueKey<U>] extends [never] ? never : U,
): IDecoder<
	{ [K in keyof U]: DecoderInput<U[K]> },
	{ [K in keyof U]: DecoderOutputOf<U[K]> }
>;
/**
 * Decode an object from decoders that output `T`.
 * The result keeps each field's issues and whether decoding is async.
 * A field decoder that accepts `undefined` makes that key optional on the input.
 *
 * @template {Record<string, unknown>} T Object output.
 * @template {ObjectDecoders<T>} [U=ObjectDecoders<T>] Field decoders. The decoder for key `K` outputs `T[K]`.
 * @param {U} decoders Field decoders.
 * @returns {ObjectDecoder<U>}
 */
export function object<
	T extends Record<string, unknown>,
	U extends ObjectDecoders<T> = ObjectDecoders<T>,
>(decoders: U): ObjectDecoder<U>;
/**
 * Decode an object with a declared input and output.
 * Pass `object<Input, Output>(decoders)` when those types are already declared.
 * Each field decoder must accept that input field and produce that output field.
 * `Input` may be `unknown` when the value is not yet checked. Field decoders
 * are then checked by output only.
 * When `Input` is an object, `Output` must use the same keys.
 *
 * @template In Object input. `unknown` checks field decoders by output only.
 * @template Out Object output. For an object input, its keys match `In`.
 * @param decoders Field decoders for `In` and `Out`.
 * @returns {IDecoder<In, Out>}
 */
export function object<
	const In,
	const Out,
	const U extends Record<
		string,
		IDecoder<unknown, unknown, CodecIssue, boolean>
	> = Record<string, IDecoder<unknown, unknown, CodecIssue, boolean>>,
>(
	decoders: unknown extends In
		? { [K in keyof Out]: DecoderWithOutput<U[K & keyof U], Out[K]> }
		: [Out] extends [ObjectOutputFor<In, Out>]
			? [In] extends [Record<string, unknown>]
				? ObjectShape<In, Out>
				: never
			: never,
): IDecoder<In, Out>;
export function object(
	decoders: Record<string, IDecoder<unknown, unknown, CodecIssue, boolean>>,
) {
	return asDecoder(
		new Codec(
			decodeObjectFunc(decoders as never),
			undefined,
			objectSchemaDescriptor(decoders),
			recordDecoderAsync(decoders),
		),
	);
}

/**
 * Create a decoder that decodes a non-empty array.
 *
 * @template T The type of the array elements.
 * @template {IDecoder<T>} U The decoder to use.
 * @param {IDecoder<T>} decoder The decoder to use for elements.
 * @returns {IDecoder<OneOrMoreDecodeResponse<U>, OneOrMoreDecodeResponse<U>, ArrayDecodeIssues<U, Issue<"array", "issue.invalidArrayElements", undefined> | Issue<"array", "issue.invalidArrayLength", { expected: 1; received: number }> | Issue<"array", "issue.unexpectedType", { expected: "type.array"; received: TypeKeys }>>>} A decoder that decodes a non-empty array.
 */
// Above the same-type overload so `IDecoder<Promise<T>>` stays
// `Promise<[T, ...T[]]>`.
export function oneOrMore<
	U extends IDecoder<any, Promise<unknown>, CodecIssue, boolean>,
>(
	decoder: U,
): IDecoder<
	Promise<[Awaited<DecoderOutputOf<U>>, ...Awaited<DecoderOutputOf<U>>[]]>,
	Promise<[Awaited<DecoderOutputOf<U>>, ...Awaited<DecoderOutputOf<U>>[]]>,
	ArrayDecodeIssues<
		U,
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
	SchemaAsyncOf<U>
>;
export function oneOrMore<T, D extends IDecoder<T, T>>(
	decoder: D & DefaultSyncDecoder<D>,
): IDecoder<[T, ...Array<T>]>;
export function oneOrMore<
	D extends IDecoder<unknown, unknown, CodecIssue, boolean>,
>(
	decoder: D & DefaultIssueDecoder<D>,
): IDecoder<
	[DecoderInput<D>, ...Array<DecoderInput<D>>],
	[DecoderOutputOf<D>, ...Array<DecoderOutputOf<D>>]
>;
export function oneOrMore<
	U extends IDecoder<unknown, unknown, CodecIssue, boolean>,
>(
	decoder: U,
): IDecoder<
	[DecoderInput<U>, ...DecoderInput<U>[]],
	[DecoderOutputOf<U>, ...DecoderOutputOf<U>[]],
	ArrayDecodeIssues<
		U,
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
	SchemaAsyncOf<U>
>;
export function oneOrMore<
	T,
	U extends IDecoder<any, T, any, any> = IDecoder<any, T, any, any>,
>(
	decoder: U,
): IDecoder<
	[T, ...T[]],
	[T, ...T[]],
	ArrayDecodeIssues<
		U,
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
	SchemaAsyncOf<U>
>;
export function oneOrMore(decoder: IDecoder<any, any, any, any>) {
	return new Codec(
		decodeOneOrMoreFunc(decoder as never),
		undefined,
		arraySchemaDescriptor(decoder, 1),
		isDecoderAsync(decoder),
	) as any;
}
/**
 * Create a decoder that makes a decoder optional.
 *
 * The input is the inner decoder's input or `undefined`. The output is the
 * inner decoder's output or `undefined`.
 * Pass `optional<Input, Output>(decoder)` when those types are already declared.
 * `Input` and `Output` are the inner types; this decoder adds `undefined`.
 * `null` in `Input` is accepted here and is not passed to the inner decoder.
 * `Input` may be `unknown` when the value is not yet checked. The inner decoder
 * is then checked by output only.
 * One type argument still names the inner output: `optional<number>(number())`.
 */
export function optional<
	D extends IDecoder<unknown, unknown, CodecIssue, boolean>,
>(
	decoder: D & DefaultIssueDecoder<D>,
): IDecoder<
	DecoderInput<D> | undefined,
	DecoderOutputOf<D> | undefined,
	IssuesFor<DecoderOutputOf<D> | undefined>,
	false,
	true
>;
export function optional<
	D extends IDecoder<any, Promise<unknown>, CodecIssue, boolean>,
>(
	decoder: D,
): IDecoder<
	DecoderInput<D> | undefined,
	Promise<Awaited<DecoderOutputOf<D>> | undefined>,
	OptionalIssues<D>,
	SchemaAsyncOf<D>,
	true
>;
export function optional<
	D extends IDecoder<unknown, unknown, CodecIssue, boolean>,
>(
	decoder: D,
): IDecoder<
	DecoderInput<D> | undefined,
	DecoderOutputOf<D> | undefined,
	OptionalIssues<D>,
	SchemaAsyncOf<D>,
	true
>;
export function optional<
	T,
	I extends CodecIssue = Issues,
	SchemaAsync extends boolean = false,
>(
	decoder: IDecoder<any, T, I, SchemaAsync>,
): IDecoder<
	OptionalDecodeResponse<T>,
	OptionalDecodeResponse<T>,
	I,
	SchemaAsync,
	true
>;
export function optional<
	const In,
	const Out,
	D extends IDecoder<unknown, unknown, CodecIssue, boolean> = IDecoder<
		unknown,
		unknown,
		CodecIssue,
		boolean
	>,
>(
	decoder: unknown extends In
		? OptionalWithOutput<D, Out>
		: IDecoder<OptionalDefined<In>, Out, CodecIssue, boolean>,
): IDecoder<
	In | undefined,
	OptionalDecodeResponse<Out>,
	IssuesFor<OptionalDecodeResponse<Out>>,
	false,
	true
>;
export function optional(
	decoder: IDecoder<unknown, unknown, CodecIssue, boolean>,
) {
	return asDecoder(
		new Codec(
			(value) => {
				if (value == null) return { ok: true, value: undefined };

				return decoder.decodeValue(value);
			},
			undefined,
			optionalSchemaDescriptor(decoder),
			isDecoderAsync(decoder),
		),
	);
}
/**
 * Creates a decoder that decodes a record.
 *
 * @template {IDecoder<unknown, Awaitable<PropertyKey>>} K The decoder to use for keys.
 * @template {IDecoder<unknown>} V The decoder to use for values.
 * @param {K} key The decoder to use for keys.
 * @param {V} value The decoder to use for values.
 * @returns {IDecoder<RecordDecodeInput<K, V>, RecordDecodeResponse<K, V>, RecordDecodeIssues<K, V, Issue<"record", "issue.invalidRecord", undefined> | Issue<"record", "issue.invalidRecordKey", { key: string }> | Issue<"record", "issue.unexpectedType", { expected: "type.object"; received: TypeKeys }>>>} A decoder that decodes a record.
 */
export function record<
	K extends IDecoder<unknown, PropertyKey, CodecIssue, boolean>,
	V extends IDecoder<any, Promise<unknown>, CodecIssue, boolean>,
>(
	key: K,
	value: V,
): IDecoder<
	RecordDecodeInput<K, V>,
	RecordDecodeResponse<K, V>,
	RecordDecodeIssues<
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
	[SchemaAsyncOf<K>, SchemaAsyncOf<V>] extends [false, false] ? false : true
>;
export function record<
	K extends IDecoder<unknown, PropertyKey, CodecIssue, boolean>,
	V extends IDecoder<unknown, unknown, CodecIssue, boolean>,
>(
	key: K,
	value: V,
): IDecoder<
	Record<DecoderInput<K> & PropertyKey, DecoderInput<V>>,
	Record<DecoderOutputOf<K> & PropertyKey, DecoderOutputOf<V>>,
	RecordDecodeIssues<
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
	[SchemaAsyncOf<K>, SchemaAsyncOf<V>] extends [false, false] ? false : true
>;
export function record<
	K extends IDecoder<unknown, Awaitable<PropertyKey>>,
	V extends IDecoder<unknown>,
>(
	key: K,
	value: V,
): IDecoder<
	RecordDecodeInput<K, V>,
	RecordDecodeResponse<K, V>,
	RecordDecodeIssues<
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
	[SchemaAsyncOf<K>, SchemaAsyncOf<V>] extends [false, false] ? false : true
>;
export function record<
	K extends IDecoder<unknown, Awaitable<PropertyKey>>,
	V extends IDecoder<unknown>,
>(key: K, value: V) {
	return new Codec<
		RecordDecodeResponse<K, V>,
		RecordDecodeIssues<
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
		[SchemaAsyncOf<K>, SchemaAsyncOf<V>] extends [false, false] ? false : true,
		RecordDecodeInput<K, V>
	>(
		decodeRecordFunc(key, value),
		undefined,
		recordSchemaDescriptor(key, value),
		isDecoderAsync(key) || isDecoderAsync(value),
	);
}
/**
 * Replaces the input schema, the output schema, or both.
 *
 * Intended for plugin authors. Import from `katabami/dev`. Decode behavior is
 * unchanged. Pass a {@link CodecSchema} to set both sides. Pass
 * `{ input, output }` to set them separately; omit a side to keep the current
 * schema. `map` and `andThen` keep the input schema and make the output schema
 * inaccessible again.
 *
 * @template T The type of the decoded value.
 * @template {Issues} I The type of the issues.
 * @param {IDecoder<T, T, I, boolean>} decoder The decoder whose schema to replace.
 * @param {CodecSchema | CodecSchemaOverride} schema The schema or schemas to use.
 * @returns {IDecoder<In, T, I, boolean>} A decoder with the same decode behavior and the given schema.
 */
export function replaceSchema<T, I extends CodecIssue, In = T>(
	decoder: IDecoder<In, T, I, boolean>,
	schema: CodecSchema,
): IDecoder<In, T, I, false>;
export function replaceSchema<T, I extends CodecIssue, In = T>(
	decoder: IDecoder<In, T, I, boolean>,
	schema: { readonly input: CodecSchema; readonly output: CodecSchema },
): IDecoder<In, T, I, false>;
export function replaceSchema<
	T,
	I extends CodecIssue,
	SchemaAsync extends boolean,
	In = T,
>(
	decoder: IDecoder<In, T, I, SchemaAsync>,
	schema: CodecSchemaOverride,
): IDecoder<In, T, I, SchemaAsync>;
export function replaceSchema<
	T,
	I extends CodecIssue,
	SchemaAsync extends boolean,
	In = T,
>(
	decoder: IDecoder<In, T, I, SchemaAsync>,
	schema: CodecSchema | CodecSchemaOverride,
): IDecoder<In, T, I, boolean> {
	if (!(decoder instanceof Codec)) {
		throw new TypeError("Expected a Katabami Decoder");
	}

	return Codec.replaceSchema(decoder as Codec<T, I, boolean, In>, schema);
}

/**
 * A decoder for strings.
 *
 * @returns {IDecoder<string, string, Issue<"string", "issue.unexpectedType", { expected: "type.string"; received: TypeKeys }>>} A decoder for strings.
 */
export function string(): IDecoder<
	string,
	string,
	Issue<
		"string",
		"issue.unexpectedType",
		{ expected: "type.string"; received: TypeKeys }
	>
> {
	return stringDecoder;
}

/**
 * Create a decoder that always succeeds with the given value.
 *
 * @template T The type of the value.
 * @param {T} value The value to always return.
 * @returns {IDecoder<T>} A decoder that always returns the given value.
 */
export function succeed<T>(value: T): IDecoder<T, T, never> {
	return new Codec<T, never>(
		decodeSucceedFunc(value),
		undefined,
		staticSchemaDescriptor(unknownSchema),
	);
}

/**
 * Create a decoder for a tuple.
 *
 * @template T The type of the tuple.
 * @template {Array<IDecoder<unknown>> | TupleDecoders<T>} U The type of the decoders.
 * @param {...U} decoders The decoders for each tuple element.
 * @returns {IDecoder<TupleDecodeResponse<U>, TupleDecodeResponse<U>, TupleDecodeIssues<U, Issue<"tuple:elements", "issue.invalidArrayElements", undefined> | Issue<"tuple:length", "issue.invalidArrayLength", { expected: number; received: number }> | Issue<"tuple:type", "issue.unexpectedType", { expected: "type.array"; received: TypeKeys }>>>} A decoder for the tuple.
 */
export function tuple<const T extends readonly unknown[] = never>(
	...decoders: [T] extends [never] ? never : SyncTupleDecoders<NoInfer<T>>
): IDecoder<NoInfer<T>>;
export function tuple<
	A extends IDecoder<
		DecoderOutputOf<A>,
		DecoderOutputOf<A>,
		CodecIssue,
		boolean
	>,
	B extends IDecoder<
		DecoderOutputOf<B>,
		DecoderOutputOf<B>,
		CodecIssue,
		boolean
	>,
>(
	first: A & (DefaultSyncDecoder<A> extends never ? never : unknown),
	second: B,
): IDecoder<[DecoderOutputOf<A>, DecoderOutputOf<B>]>;
export function tuple<
	D extends IDecoder<unknown, unknown, CodecIssue, boolean>,
>(
	decoder: D & DefaultIssueDecoder<D>,
): IDecoder<[DecoderInput<D>], [DecoderOutputOf<D>]>;
export function tuple<
	A extends IDecoder<unknown, unknown, CodecIssue, boolean>,
	B extends IDecoder<unknown, unknown, CodecIssue, boolean>,
>(
	first: A & DefaultIssueDecoder<A>,
	second: B,
): IDecoder<
	[DecoderInput<A>, DecoderInput<B>],
	[DecoderOutputOf<A>, DecoderOutputOf<B>]
>;
export function tuple<
	A extends IDecoder<unknown, unknown, CodecIssue, boolean>,
	B extends IDecoder<unknown, unknown, CodecIssue, boolean>,
>(
	first: A,
	second: B & DefaultIssueDecoder<B>,
): IDecoder<
	[DecoderInput<A>, DecoderInput<B>],
	[DecoderOutputOf<A>, DecoderOutputOf<B>]
>;
export function tuple<
	D extends IDecoder<any, Promise<unknown>, CodecIssue, boolean>,
>(
	decoder: D,
): IDecoder<
	Promise<[Awaited<DecoderOutputOf<D>>]>,
	Promise<[Awaited<DecoderOutputOf<D>>]>,
	TupleDecodeIssues<[D], TupleContainerIssues>,
	SchemaAsyncOf<D>
>;
export function tuple<
	D extends IDecoder<unknown, unknown, CodecIssue, boolean>,
>(
	decoder: D,
): IDecoder<
	[DecoderInput<D>],
	[DecoderOutputOf<D>],
	TupleDecodeIssues<[D], TupleContainerIssues>,
	SchemaAsyncOf<D>
>;
export function tuple<
	A extends IDecoder<any, Promise<unknown>, CodecIssue, boolean>,
	B extends IDecoder<unknown, unknown, CodecIssue, boolean>,
	U extends Array<IDecoder<unknown>> = [A, B],
>(
	first: A,
	second: B,
): IDecoder<
	Promise<[Awaited<DecoderOutputOf<A>>, Awaited<DecoderOutputOf<B>>]>,
	Promise<[Awaited<DecoderOutputOf<A>>, Awaited<DecoderOutputOf<B>>]>,
	TupleDecodeIssues<U, TupleContainerIssues>,
	[SchemaAsyncOf<A>, SchemaAsyncOf<B>] extends [false, false] ? false : true
>;
export function tuple<
	A extends IDecoder<unknown, unknown, CodecIssue, boolean>,
	B extends IDecoder<any, Promise<unknown>, CodecIssue, boolean>,
	U extends Array<IDecoder<unknown>> = [A, B],
>(
	first: A,
	second: B,
): IDecoder<
	Promise<[Awaited<DecoderOutputOf<A>>, Awaited<DecoderOutputOf<B>>]>,
	Promise<[Awaited<DecoderOutputOf<A>>, Awaited<DecoderOutputOf<B>>]>,
	TupleDecodeIssues<U, TupleContainerIssues>,
	[SchemaAsyncOf<A>, SchemaAsyncOf<B>] extends [false, false] ? false : true
>;
export function tuple<
	A extends IDecoder<unknown, unknown, CodecIssue, boolean>,
	B extends IDecoder<unknown, unknown, CodecIssue, boolean>,
	U extends Array<IDecoder<unknown>> = [A, B],
>(
	first: A,
	second: B,
): IDecoder<
	[DecoderInput<A>, DecoderInput<B>],
	[DecoderOutputOf<A>, DecoderOutputOf<B>],
	TupleDecodeIssues<U, TupleContainerIssues>,
	[SchemaAsyncOf<A>, SchemaAsyncOf<B>] extends [false, false] ? false : true
>;
export function tuple<
	T extends unknown[],
	U extends Array<IDecoder<unknown>> | TupleDecoders<T> = TupleDecoders<T>,
>(
	...decoders: U
): IDecoder<
	TupleDecodeResponse<U>,
	TupleDecodeResponse<U>,
	TupleDecodeIssues<U, TupleContainerIssues>,
	TupleSchemaHasPromise<U> extends true ? true : false
>;
export function tuple(...decoders: Array<IDecoder<any, any, any, any>>) {
	return new Codec(
		decodeTupleFunc(decoders as never),
		undefined,
		tupleSchemaDescriptor(decoders as never),
		anyDecoderAsync(decoders as never),
	) as any;
}
/**
 * Create a decoder that accepts any of the given decoders.
 *
 * @template T The type of the value.
 * @template U The type of the decoders.
 * @param {U} decoders The decoders to use.
 * @returns {IDecoder<UnionDecodeResponse<U>>} A decoder that accepts any of the given decoders.
 */
export function union<
	A extends IDecoder<
		DecoderOutputOf<A>,
		DecoderOutputOf<A>,
		CodecIssue,
		boolean
	>,
	B extends IDecoder<
		DecoderOutputOf<B>,
		DecoderOutputOf<B>,
		CodecIssue,
		boolean
	>,
>(
	first: A & (DefaultSyncDecoder<A> extends never ? never : unknown),
	second: B,
): IDecoder<DecoderOutputOf<A> | DecoderOutputOf<B>>;
export function union<
	A extends IDecoder<unknown, unknown, CodecIssue, boolean>,
	B extends IDecoder<unknown, unknown, CodecIssue, boolean>,
>(
	first: A & DefaultIssueDecoder<A>,
	second: B,
): IDecoder<
	DecoderInput<A> | DecoderInput<B>,
	DecoderOutputOf<A> | DecoderOutputOf<B>
>;
export function union<
	A extends IDecoder<unknown, unknown, CodecIssue, boolean>,
	B extends IDecoder<unknown, unknown, CodecIssue, boolean>,
>(
	first: A,
	second: B & DefaultIssueDecoder<B>,
): IDecoder<
	DecoderInput<A> | DecoderInput<B>,
	DecoderOutputOf<A> | DecoderOutputOf<B>
>;
export function union<
	A extends IDecoder<any, Promise<unknown>, CodecIssue, boolean>,
	B extends IDecoder<unknown, unknown, CodecIssue, boolean>,
>(
	first: A,
	second: B,
): IDecoder<
	DecoderInput<A> | DecoderInput<B>,
	Promise<Awaited<DecoderOutputOf<A>> | Awaited<DecoderOutputOf<B>>>,
	UnionDecodeIssues<[A, B], UnionContainerIssues>,
	[SchemaAsyncOf<A>, SchemaAsyncOf<B>] extends [false, false] ? false : true
>;
export function union<
	A extends IDecoder<unknown, unknown, CodecIssue, boolean>,
	B extends IDecoder<any, Promise<unknown>, CodecIssue, boolean>,
>(
	first: A,
	second: B,
): IDecoder<
	DecoderInput<A> | DecoderInput<B>,
	Promise<Awaited<DecoderOutputOf<A>> | Awaited<DecoderOutputOf<B>>>,
	UnionDecodeIssues<[A, B], UnionContainerIssues>,
	[SchemaAsyncOf<A>, SchemaAsyncOf<B>] extends [false, false] ? false : true
>;
export function union<
	A extends IDecoder<unknown, unknown, CodecIssue, boolean>,
	B extends IDecoder<unknown, unknown, CodecIssue, boolean>,
>(
	first: A,
	second: B,
): IDecoder<
	DecoderInput<A> | DecoderInput<B>,
	DecoderOutputOf<A> | DecoderOutputOf<B>,
	UnionDecodeIssues<[A, B], UnionContainerIssues>,
	[SchemaAsyncOf<A>, SchemaAsyncOf<B>] extends [false, false] ? false : true
>;
export function union<
	T,
	U extends Array<IDecoder<unknown>> | UnionDecoders<T> = UnionDecoders<T>,
>(
	...decoders: U
): IDecoder<
	UnionDecodeResponse<U>,
	UnionDecodeResponse<U>,
	UnionDecodeIssues<U, UnionContainerIssues>,
	TupleSchemaHasPromise<U> extends true ? true : false
>;
export function union<T>(
	...decoders: Array<IDecoder<any, T, CodecIssue, boolean>>
): IDecoder<T>;
export function union(...decoders: Array<IDecoder<any, any, any, any>>) {
	return new Codec(
		decodeUnionFunc(decoders as never),
		undefined,
		unionSchemaDescriptor(decoders as never),
		anyDecoderAsync(decoders as never),
	) as any;
}
