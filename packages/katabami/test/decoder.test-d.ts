import { assertType, describe, expectTypeOf, test } from "vitest";
import {
	type Awaitable,
	createIssues,
	type Decoder,
	type Infer,
	type Issue,
	type Issues,
	type Primitive,
	type StandardSchemaV1,
	type UnionDecodeIssues,
	decoder as katabamiDecoder,
	type Resolved,
} from "../src";

const {
	array,
	at,
	boolean,
	failed,
	field,
	index,
	int,
	lazy,
	literal,
	map,
	nullable,
	number,
	object,
	oneOrMore,
	optional,
	record,
	string,
	succeed,
	tuple,
	union,
	value,
} = katabamiDecoder;

describe("Decoder", () => {
	describe("array", () => {
		test("fixed", () => {
			const _decoder = array<number>(number());

			expectTypeOf<Infer<typeof _decoder>>().toEqualTypeOf<Array<number>>();
			assertType<Decoder<Array<number>>>(_decoder);
		});

		test("complement", () => {
			const _decoder = array(number());

			expectTypeOf<Infer<typeof _decoder>>().toEqualTypeOf<Array<number>>();
			assertType<Decoder<Array<number>>>(_decoder);
		});

		test("has promise", () => {
			const _decoder = array(
				number().andThen(() => {
					return new Promise<Decoder<number>>((resolve) => resolve(int()));
				}),
			);

			expectTypeOf<Infer<typeof _decoder>>().toEqualTypeOf<
				Promise<Array<number>>
			>();
		});

		test("union", () => {
			const _decoder = array(union(string(), number()));

			expectTypeOf<Infer<typeof _decoder>>().toEqualTypeOf<
				Array<number | string>
			>();
			assertType<Decoder<Array<number | string>>>(_decoder);
		});

		test("generic", () => {
			const fixed = <T>(decoder: Decoder<T>) => array<T>(decoder);
			const inferred = <T>(decoder: Decoder<T>): Decoder<Array<T>> =>
				array(decoder);

			expectTypeOf<Infer<ReturnType<typeof fixed<number>>>>().toEqualTypeOf<
				Array<number>
			>();
			assertType<Decoder<Array<number>>>(fixed(number()));
			expectTypeOf<ReturnType<typeof inferred<number>>>().toEqualTypeOf<
				Decoder<Array<number>>
			>();
		});

		test("explicit element type accepts catch issues", () => {
			const caught = <T extends Primitive>(
				key: T,
			): Decoder<T, T, Issues<Issue<"literal", "issue.failedToDecode">>> =>
				literal(key).catch(() => {
					return {
						issues: createIssues("literal", "issue.failedToDecode"),
						ok: false,
					};
				});
			const inferred = <T extends Primitive>(key: T) => array<T>(caught(key));

			expectTypeOf<Infer<ReturnType<typeof inferred<string>>>>().toEqualTypeOf<
				Array<string>
			>();
		});

		test("literal element follows the declared array", () => {
			const inferred = <T extends Primitive>(key: T): Decoder<{ foo: T[] }> =>
				object<{ foo: T[] }>({ foo: array(literal(key)) });

			expectTypeOf<ReturnType<typeof inferred<string>>>().toEqualTypeOf<
				Decoder<{ foo: Array<string> }>
			>();
		});

		test("explicit literal element follows the declared array", () => {
			const inferred = <T extends Primitive>(key: T): Decoder<{ foo: T[] }> =>
				object<{ foo: T[] }>({ foo: array<T>(literal(key)) });

			expectTypeOf<ReturnType<typeof inferred<string>>>().toEqualTypeOf<
				Decoder<{ foo: Array<string> }>
			>();
		});

		test("promise element stays a promise of the array", () => {
			const inferred = <T extends Primitive>(
				decoded: Decoder<Promise<T>>,
			): Decoder<{ foo: Promise<T[]> }> =>
				object<{ foo: Promise<T[]> }>({ foo: array(decoded) });

			expectTypeOf<ReturnType<typeof inferred<string>>>().toEqualTypeOf<
				Decoder<{ foo: Promise<Array<string>> }>
			>();
		});

		test("input and output differ", () => {
			const inferred = <In, Out>(
				decoder: Decoder<In, Out>,
			): Decoder<Array<In>, Array<Out>> => array(decoder);

			expectTypeOf<ReturnType<typeof inferred<string, number>>>().toEqualTypeOf<
				Decoder<Array<string>, Array<number>>
			>();
		});
	});

	describe("at", () => {
		describe("sync", () => {
			test("fixed", () => {
				const _decoder = at<string>(["foo", "bar"], string());

				expectTypeOf<Infer<typeof _decoder>>().toEqualTypeOf<string>();
				assertType<Decoder<string>>(_decoder);
			});

			test("complement", () => {
				const _decoder = at(["foo", "bar"], string());

				expectTypeOf<Infer<typeof _decoder>>().toEqualTypeOf<string>();
				assertType<Decoder<string>>(_decoder);
			});

			test("equivalent to nested field", () => {
				const _at = at(["foo", "bar"], string());
				const _field = field("foo", field("bar", string()));

				expectTypeOf<Infer<typeof _at>>().toEqualTypeOf<Infer<typeof _field>>();
			});
		});

		describe("async", () => {
			test("fixed", () => {
				const _decoder = at<string>(["foo", "bar"], string()).andThen(
					(value) => {
						return new Promise<Decoder<string>>((resolve) =>
							resolve(succeed(value)),
						);
					},
				);

				expectTypeOf<Infer<typeof _decoder>>().toEqualTypeOf<Promise<string>>();
			});

			test("complement", () => {
				const _decoder = at(["foo", "bar"], string()).andThen((value) => {
					return new Promise<Decoder<string>>((resolve) =>
						resolve(succeed(value)),
					);
				});

				expectTypeOf<Infer<typeof _decoder>>().toEqualTypeOf<Promise<string>>();
			});
		});
	});

	describe("boolean", () => {
		test("fixed", () => {
			const _decoder = boolean();

			expectTypeOf<Infer<typeof _decoder>>().toEqualTypeOf<boolean>();
			assertType<Decoder<boolean>>(_decoder);
		});

		test("promise", () => {
			const _decoder = boolean().andThen((value) => {
				return new Promise<Decoder<boolean>>((resolve) =>
					resolve(succeed(value)),
				);
			});

			expectTypeOf<Infer<typeof _decoder>>().toEqualTypeOf<Promise<boolean>>();
		});
	});

	describe("failed", () => {
		test("sync", () => {
			const _decoder = failed();

			expectTypeOf<Infer<typeof _decoder>>().toEqualTypeOf<never>();
			assertType<Decoder<never>>(_decoder);
		});

		test("promise", () => {
			const _decoder = failed().andThen((value) => {
				return new Promise<Decoder<never>>((resolve) =>
					resolve(succeed(value)),
				);
			});

			expectTypeOf<Infer<typeof _decoder>>().toEqualTypeOf<Promise<never>>();
		});
	});

	describe("field", () => {
		describe("sync", () => {
			test("fixed", () => {
				const _decoder = field<string>("foo", string());

				expectTypeOf<Infer<typeof _decoder>>().toEqualTypeOf<string>();
				assertType<Decoder<string>>(_decoder);
			});

			test("complement", () => {
				const _decoder = field("foo", string());

				expectTypeOf<Infer<typeof _decoder>>().toEqualTypeOf<string>();
				assertType<Decoder<string>>(_decoder);
			});
		});

		describe("async", () => {
			test("fixed", () => {
				const _decoder = field<string>("foo", string()).andThen((value) => {
					return new Promise<Decoder<string>>((resolve) =>
						resolve(succeed(value)),
					);
				});

				expectTypeOf<Infer<typeof _decoder>>().toEqualTypeOf<Promise<string>>();
			});

			test("complement", () => {
				const _decoder = field("foo", string()).andThen((value) => {
					return new Promise<Decoder<string>>((resolve) =>
						resolve(succeed(value)),
					);
				});

				expectTypeOf<Infer<typeof _decoder>>().toEqualTypeOf<Promise<string>>();
			});
		});
	});

	describe("index", () => {
		describe("sync", () => {
			test("fixed", () => {
				const _decoder = index<string>(0, string());

				expectTypeOf<Infer<typeof _decoder>>().toEqualTypeOf<string>();
				assertType<Decoder<string>>(_decoder);
			});

			test("complement", () => {
				const _decoder = index(0, string());

				expectTypeOf<Infer<typeof _decoder>>().toEqualTypeOf<string>();
				assertType<Decoder<string>>(_decoder);
			});
		});

		describe("async", () => {
			test("fixed", () => {
				const _decoder = index<string>(0, string()).andThen((value) => {
					return new Promise<Decoder<string>>((resolve) =>
						resolve(succeed(value)),
					);
				});

				expectTypeOf<Infer<typeof _decoder>>().toEqualTypeOf<Promise<string>>();
			});

			test("complement", () => {
				const _decoder = index(0, string()).andThen((value) => {
					return new Promise<Decoder<string>>((resolve) =>
						resolve(succeed(value)),
					);
				});

				expectTypeOf<Infer<typeof _decoder>>().toEqualTypeOf<Promise<string>>();
			});
		});
	});

	describe("int", () => {
		test("fixed", () => {
			const _decoder = int();

			expectTypeOf<Infer<typeof _decoder>>().toEqualTypeOf<number>();
			assertType<Decoder<number>>(_decoder);
		});

		test("complement", () => {
			const _decoder = int();

			expectTypeOf<Infer<typeof _decoder>>().toEqualTypeOf<number>();
			assertType<Decoder<number>>(_decoder);
		});

		test("promise", () => {
			const _decoder = int().andThen((value) => {
				return new Promise<Decoder<number>>((resolve) =>
					resolve(succeed(value)),
				);
			});

			expectTypeOf<Infer<typeof _decoder>>().toEqualTypeOf<Promise<number>>();
		});
	});

	describe("literal", () => {
		test("sync", () => {
			const _decoder = literal("foo");

			expectTypeOf<Infer<typeof _decoder>>().toEqualTypeOf<"foo">();
			assertType<Decoder<"foo">>(_decoder);
		});

		test("null", () => {
			const _decoder = literal(null);

			expectTypeOf<Infer<typeof _decoder>>().toEqualTypeOf<null>();
			assertType<Decoder<null>>(_decoder);
		});

		test("keeps a generic key", () => {
			const inferred = <Out>(key: keyof Out): Decoder<keyof Out> =>
				literal(key);

			expectTypeOf<ReturnType<typeof inferred<{ b: number }>>>().toEqualTypeOf<
				Decoder<"b">
			>();
		});

		test("promise", () => {
			const _decoder = literal("foo").andThen((value) => {
				return new Promise<Decoder<"foo">>((resolve) =>
					resolve(succeed(value)),
				);
			});

			expectTypeOf<Infer<typeof _decoder>>().toEqualTypeOf<Promise<"foo">>();
		});
	});

	describe("map", () => {
		test("fixed", () => {
			const _decoder = map<
				{ bar: number; foo: number },
				[Decoder<number>, Decoder<number>]
			>(
				(foo, bar) => ({ bar, foo }),
				field("foo", number()),
				field("bar", number()),
			);

			expectTypeOf<Infer<typeof _decoder>>().toEqualTypeOf<{
				bar: number;
				foo: number;
			}>();
			assertType<Decoder<{ bar: number; foo: number }>>(_decoder);
		});

		test("complement", () => {
			const _decoder = map(
				(foo, bar) => ({ bar, foo }),
				field("foo", number()),
				field("bar", number()),
			);

			expectTypeOf<Infer<typeof _decoder>>().toEqualTypeOf<{
				bar: number;
				foo: number;
			}>();
			assertType<Decoder<{ bar: number; foo: number }>>(_decoder);
		});

		test("has promise decoder", () => {
			const _decoder = map(
				(foo, bar) => ({ bar, foo }),
				field(
					"foo",
					number().andThen((value) => {
						return new Promise<Decoder<number>>((resolve) =>
							resolve(succeed(value)),
						);
					}),
				),
				field("bar", number()),
			);

			expectTypeOf<Infer<typeof _decoder>>().toEqualTypeOf<
				Promise<{
					bar: number;
					foo: number;
				}>
			>();
		});

		test("generic", () => {
			const fixed = <T>(decoder: Decoder<T>) =>
				map<Resolved<T>, [Decoder<T>]>((value) => value, decoder);
			const inferred = <T>(decoder: Decoder<T>): Decoder<T> =>
				map((value) => value, decoder);

			expectTypeOf<ReturnType<typeof inferred<number>>>().toEqualTypeOf<
				Decoder<number>
			>();
			expectTypeOf<ReturnType<typeof fixed<number>>>().toEqualTypeOf<
				Decoder<number>
			>();
		});

		test("literal identity follows the declared output", () => {
			const inferred = <T extends Primitive>(key: T): Decoder<{ foo: T }> =>
				object<{ foo: T }>({ foo: map((value) => value, literal(key)) });

			expectTypeOf<ReturnType<typeof inferred<string>>>().toEqualTypeOf<
				Decoder<{ foo: string }>
			>();
		});

		test("identity keeps separate input and output", () => {
			const inferred = <In, Out>(decoder: Decoder<In, Out>): Decoder<In, Out> =>
				map((value) => value, decoder);

			expectTypeOf<ReturnType<typeof inferred<string, number>>>().toEqualTypeOf<
				Decoder<string, number>
			>();
		});

		test("has promise map function", () => {
			const _decoder = map(
				async (foo, bar) => {
					await new Promise((resolve) => setTimeout(resolve, 100));
					return { bar, foo };
				},
				field("foo", number()),
				field("bar", number()),
			);

			expectTypeOf<Infer<typeof _decoder>>().toEqualTypeOf<
				Promise<{
					bar: number;
					foo: number;
				}>
			>();
		});
	});

	describe("nullable", () => {
		describe("sync", () => {
			test("fixed", () => {
				const _decoder = nullable<number>(number());

				expectTypeOf<Infer<typeof _decoder>>().toEqualTypeOf<null | number>();
				assertType<Decoder<null | number>>(_decoder);
			});

			test("complement", () => {
				const _decoder = nullable(number());

				expectTypeOf<Infer<typeof _decoder>>().toEqualTypeOf<null | number>();
				assertType<Decoder<null | number>>(_decoder);
			});

			test("literal value follows the declared output", () => {
				const inferred = <T extends Primitive>(
					key: T,
				): Decoder<{ foo: null | T }> =>
					object<{ foo: null | T }>({ foo: nullable(literal(key)) });

				expectTypeOf<ReturnType<typeof inferred<string>>>().toEqualTypeOf<
					Decoder<{ foo: null | string }>
				>();
			});

			test("input and output differ", () => {
				const inferred = <In, Out>(
					decoder: Decoder<In, Out>,
				): Decoder<In | null, null | Out> => nullable(decoder);

				expectTypeOf<
					ReturnType<typeof inferred<string, number>>
				>().toEqualTypeOf<Decoder<null | string, null | number>>();
			});
		});

		describe("async", () => {
			test("fixed", () => {
				const _decoder = nullable<Promise<number>>(
					number().andThen((value) => {
						return new Promise<Decoder<number>>((resolve) =>
							resolve(succeed(value)),
						);
					}),
				);

				expectTypeOf<Infer<typeof _decoder>>().toEqualTypeOf<
					Promise<null | number>
				>();
			});

			test("complement", () => {
				const _decoder = nullable(
					number().andThen((value) => {
						return new Promise<Decoder<number>>((resolve) =>
							resolve(succeed(value)),
						);
					}),
				);

				expectTypeOf<Infer<typeof _decoder>>().toEqualTypeOf<
					Promise<null | number>
				>();
			});
		});
	});

	describe("number", () => {
		test("sync", () => {
			const _decoder = number();

			expectTypeOf<Infer<typeof _decoder>>().toEqualTypeOf<number>();
			assertType<Decoder<number>>(_decoder);
		});

		test("promise", () => {
			const _decoder = number().andThen((value) => {
				return new Promise<Decoder<number>>((resolve) =>
					resolve(succeed(value)),
				);
			});

			expectTypeOf<Infer<typeof _decoder>>().toEqualTypeOf<Promise<number>>();
		});
	});

	describe("object", () => {
		test("fixed", () => {
			const _decoder = object<{ num: number; optionalStr?: string }>({
				num: number(),
				optionalStr: optional(string()),
			});

			expectTypeOf<Infer<typeof _decoder>>().toEqualTypeOf<{
				num: number;
				optionalStr: string | undefined;
			}>();
		});

		test("complement", () => {
			const _decoder = object({
				num: number(),
				optionalStr: optional(string()),
			});

			expectTypeOf<Infer<typeof _decoder>>().toEqualTypeOf<{
				num: number;
				optionalStr: string | undefined;
			}>();
			assertType<
				Decoder<
					{ num: number; optionalStr?: string },
					{ num: number; optionalStr: string | undefined }
				>
			>(_decoder);
		});

		test("has promise", () => {
			const _decoder = object({
				num: number().andThen((value) => {
					return new Promise<Decoder<number>>((resolve) =>
						resolve(succeed(value)),
					);
				}),
				optionalStr: optional(string()),
			});

			expectTypeOf<
				StandardSchemaV1.InferInput<typeof _decoder>
			>().toEqualTypeOf<{
				num: number;
				optionalStr?: string;
			}>();
			expectTypeOf<Infer<typeof _decoder>>().toEqualTypeOf<
				Promise<{
					num: number;
					optionalStr: string | undefined;
				}>
			>();
		});

		test("nullable field", () => {
			const _decoder = object({
				nullableStr: nullable(string()),
				num: number(),
			});

			expectTypeOf<
				StandardSchemaV1.InferInput<typeof _decoder>
			>().toEqualTypeOf<{
				nullableStr: null | string;
				num: number;
			}>();
			expectTypeOf<Infer<typeof _decoder>>().toEqualTypeOf<{
				nullableStr: null | string;
				num: number;
			}>();
		});

		test("input follows field decoders and output follows their results", () => {
			const mapped = object({
				foo: string().map((value) => value.length),
			});
			const chained: Decoder<{ foo: string }, { foo: number }> = object({
				foo: string().andThen(() => succeed(1)),
			});

			expectTypeOf<StandardSchemaV1.InferInput<typeof mapped>>().toEqualTypeOf<{
				foo: string;
			}>();
			expectTypeOf<Infer<typeof mapped>>().toEqualTypeOf<{
				foo: number;
			}>();
			expectTypeOf<
				StandardSchemaV1.InferInput<typeof chained>
			>().toEqualTypeOf<{
				foo: string;
			}>();
			expectTypeOf<Infer<typeof chained>>().toEqualTypeOf<{
				foo: number;
			}>();
		});

		test("follows a declared input and output", () => {
			const decoded = object<{ foo: string }, { foo: number }>({
				foo: string().map((value) => value.length),
			});

			expectTypeOf<
				StandardSchemaV1.InferInput<typeof decoded>
			>().toEqualTypeOf<{
				foo: string;
			}>();
			expectTypeOf<Infer<typeof decoded>>().toEqualTypeOf<{
				foo: number;
			}>();

			object<{ foo: string }, { foo: number }>({
				// @ts-expect-error number decoder does not accept the string field
				foo: number(),
			});

			object<{ foo: string }, { foo: number }>({
				// @ts-expect-error string decoder outputs string, not number
				foo: string(),
			});
		});

		test("unknown input accepts any value and checks the output", () => {
			const decoded = object<unknown, { foo: number }>({
				foo: string().map((value) => value.length),
			});

			expectTypeOf<
				StandardSchemaV1.InferInput<typeof decoded>
			>().toEqualTypeOf<unknown>();
			expectTypeOf<Infer<typeof decoded>>().toEqualTypeOf<{
				foo: number;
			}>();

			object<unknown, { foo: number }>({
				// @ts-expect-error string decoder outputs string, not number
				foo: string(),
			});
			// @ts-expect-error string is not an object input
			object<string, { foo: number }>({
				foo: string().map((value) => value.length),
			});
		});

		test("generic", () => {
			const fixed = <T>(decoder: Decoder<T>) =>
				object<{ foo: T }>({ foo: decoder });
			const inferred = <T>(decoder: Decoder<T>): Decoder<{ foo: T }> =>
				object({ foo: decoder });

			expectTypeOf<ReturnType<typeof fixed<number>>>().toEqualTypeOf<
				Decoder<{ foo: number }>
			>();
			expectTypeOf<ReturnType<typeof inferred<number>>>().toEqualTypeOf<
				Decoder<{ foo: number }>
			>();
		});

		test("input and output differ", () => {
			const inferred = <In, Out>(
				decoder: Decoder<In, Out>,
			): Decoder<{ foo: In }, { foo: Out }> => object({ foo: decoder });

			expectTypeOf<ReturnType<typeof inferred<string, number>>>().toEqualTypeOf<
				Decoder<{ foo: string }, { foo: number }>
			>();
		});

		test("mapped output type arguments follow a generic input", () => {
			type X<T> = { [key in keyof T]: T[key] & { _out: never } };

			const inferred = <T>(decoders: {
				[key in keyof T]: Decoder<T[key], X<T[key]>>;
			}) => object<T, X<T>>(decoders as never);

			expectTypeOf<
				ReturnType<typeof inferred<{ foo: string }>>
			>().toEqualTypeOf<
				Decoder<{ foo: string }, { foo: string & { _out: never } }>
			>();
		});

		test("nested literal key follows the declared object", () => {
			const inferred = <In extends object, Out extends object>(
				decoded: Decoder<In, Out>,
				key: keyof Out & string,
			): Decoder<
				{
					bar: { key: keyof Out & string };
					foo: In;
					key: keyof Out & string;
				},
				{
					bar: { key: keyof Out & string };
					foo: Out;
					key: keyof Out & string;
				}
			> =>
				object<
					{
						bar: { key: keyof Out & string };
						foo: In;
						key: keyof Out & string;
					},
					{
						bar: { key: keyof Out & string };
						foo: Out;
						key: keyof Out & string;
					}
				>({
					bar: object({ key: literal(key) }),
					foo: decoded,
					key: literal(key),
				});

			expectTypeOf<
				ReturnType<typeof inferred<{ a: string }, { b: number }>>
			>().toEqualTypeOf<
				Decoder<
					{ bar: { key: "b" }; foo: { a: string }; key: "b" },
					{ bar: { key: "b" }; foo: { b: number }; key: "b" }
				>
			>();
		});

		test("array field keeps separate input and output", () => {
			const inferred = <In, Out>(
				decoder: Decoder<In, Out>,
			): Decoder<{ foo: In[] }, { foo: Out[] }> =>
				object({ foo: array(decoder) });

			expectTypeOf<ReturnType<typeof inferred<string, number>>>().toEqualTypeOf<
				Decoder<{ foo: string[] }, { foo: number[] }>
			>();
		});

		test("tuple field keeps separate input and output", () => {
			const inferred = <In, Out>(
				decoder: Decoder<In, Out>,
			): Decoder<{ foo: [In] }, { foo: [Out] }> =>
				object({ foo: tuple(decoder) });

			expectTypeOf<ReturnType<typeof inferred<string, number>>>().toEqualTypeOf<
				Decoder<{ foo: [string] }, { foo: [number] }>
			>();
		});

		test("oneOrMore field keeps separate input and output", () => {
			const inferred = <In, Out>(
				decoder: Decoder<In, Out>,
			): Decoder<{ foo: [In, ...In[]] }, { foo: [Out, ...Out[]] }> =>
				object({ foo: oneOrMore(decoder) });

			expectTypeOf<ReturnType<typeof inferred<string, number>>>().toEqualTypeOf<
				Decoder<{ foo: [string, ...string[]] }, { foo: [number, ...number[]] }>
			>();
		});

		test("optional value keeps separate input and output", () => {
			const inferred = <In, Out>(
				decoder: Decoder<In, Out>,
			): Decoder<{ foo: In | undefined }, { foo: Out | undefined }> =>
				object({ foo: optional(decoder) });

			expectTypeOf<ReturnType<typeof inferred<string, number>>>().toEqualTypeOf<
				Decoder<{ foo: string | undefined }, { foo: number | undefined }>
			>();
		});

		test("optional partial value is an optional property", () => {
			const inferred = <In, Out>(
				decoder: Decoder<Partial<In>, Partial<Out>>,
				baz: keyof Out,
			): Decoder<
				{ bar: boolean; baz: keyof Out; foo?: Partial<In> },
				{ bar: boolean; baz: keyof Out; foo?: Partial<Out> }
			> =>
				object({
					bar: boolean(),
					baz: literal(baz),
					foo: optional(decoder),
				});

			expectTypeOf<
				ReturnType<typeof inferred<{ a: string }, { b: number }>>
			>().toEqualTypeOf<
				Decoder<
					{ bar: boolean; baz: "b"; foo?: Partial<{ a: string }> },
					{ bar: boolean; baz: "b"; foo?: Partial<{ b: number }> }
				>
			>();
		});

		test("nullable field keeps separate input and output", () => {
			const inferred = <In, Out>(
				decoder: Decoder<In, Out>,
			): Decoder<{ foo: In | null }, { foo: null | Out }> =>
				object({ foo: nullable(decoder) });

			expectTypeOf<ReturnType<typeof inferred<string, number>>>().toEqualTypeOf<
				Decoder<{ foo: null | string }, { foo: null | number }>
			>();
		});

		test("tuple pair field keeps separate input and output", () => {
			const inferred = <In, Out>(
				decoder: Decoder<In, Out>,
			): Decoder<{ foo: [In, "foo"] }, { foo: [Out, "foo"] }> =>
				object({ foo: tuple(decoder, literal("foo")) });

			expectTypeOf<ReturnType<typeof inferred<string, number>>>().toEqualTypeOf<
				Decoder<{ foo: [string, "foo"] }, { foo: [number, "foo"] }>
			>();
		});

		test("optional field may be omitted from the input", () => {
			const _decoder = object({
				num: number(),
				optionalStr: optional(string()),
			});

			expectTypeOf<
				StandardSchemaV1.InferInput<typeof _decoder>
			>().toEqualTypeOf<{
				num: number;
				optionalStr?: string;
			}>();
			expectTypeOf<Infer<typeof _decoder>>().toEqualTypeOf<{
				num: number;
				optionalStr: string | undefined;
			}>();
		});
	});

	describe("oneOrMore", () => {
		test("fixed", () => {
			const _decoder = oneOrMore<number>(number());

			expectTypeOf<Infer<typeof _decoder>>().toEqualTypeOf<
				[number, ...number[]]
			>();
			assertType<Decoder<[number, ...number[]]>>(_decoder);
		});

		test("complement", () => {
			const _decoder = oneOrMore(number());

			expectTypeOf<Infer<typeof _decoder>>().toEqualTypeOf<
				[number, ...number[]]
			>();
			assertType<Decoder<[number, ...number[]]>>(_decoder);
		});

		test("has promise", () => {
			const _decoder = oneOrMore(
				number().andThen(() => {
					return new Promise<Decoder<number>>((resolve) => resolve(int()));
				}),
			);

			expectTypeOf<Infer<typeof _decoder>>().toEqualTypeOf<
				Promise<[number, ...number[]]>
			>();
		});

		test("literal element follows the declared non-empty array", () => {
			const inferred = <T extends Primitive>(
				key: T,
			): Decoder<{ foo: [T, ...T[]] }> =>
				object<{ foo: [T, ...T[]] }>({ foo: oneOrMore(literal(key)) });

			expectTypeOf<ReturnType<typeof inferred<string>>>().toEqualTypeOf<
				Decoder<{ foo: [string, ...string[]] }>
			>();
		});

		test("explicit literal element follows the declared non-empty array", () => {
			const inferred = <T extends Primitive>(
				key: T,
			): Decoder<{ foo: [T, ...T[]] }> =>
				object<{ foo: [T, ...T[]] }>({ foo: oneOrMore<T>(literal(key)) });

			expectTypeOf<ReturnType<typeof inferred<string>>>().toEqualTypeOf<
				Decoder<{ foo: [string, ...string[]] }>
			>();
		});

		test("promise element stays a promise of the non-empty array", () => {
			const inferred = <T extends Primitive>(
				decoded: Decoder<Promise<T>>,
			): Decoder<{ foo: Promise<[T, ...T[]]> }> =>
				object<{ foo: Promise<[T, ...T[]]> }>({ foo: oneOrMore(decoded) });

			expectTypeOf<ReturnType<typeof inferred<string>>>().toEqualTypeOf<
				Decoder<{ foo: Promise<[string, ...string[]]> }>
			>();
		});

		test("input and output differ", () => {
			const inferred = <In, Out>(
				decoder: Decoder<In, Out>,
			): Decoder<[In, ...In[]], [Out, ...Out[]]> => oneOrMore(decoder);

			expectTypeOf<ReturnType<typeof inferred<string, number>>>().toEqualTypeOf<
				Decoder<[string, ...string[]], [number, ...number[]]>
			>();
		});
	});

	describe("optional", () => {
		describe("sync", () => {
			test("fixed", () => {
				const _decoder = optional<number>(number());

				expectTypeOf<
					StandardSchemaV1.InferInput<typeof _decoder>
				>().toEqualTypeOf<number | undefined>();
				expectTypeOf<Infer<typeof _decoder>>().toEqualTypeOf<
					number | undefined
				>();
				assertType<Decoder<number | undefined>>(_decoder);
			});

			test("complement", () => {
				const _decoder = optional(number());

				expectTypeOf<
					StandardSchemaV1.InferInput<typeof _decoder>
				>().toEqualTypeOf<number | undefined>();
				expectTypeOf<Infer<typeof _decoder>>().toEqualTypeOf<
					number | undefined
				>();
				assertType<Decoder<number | undefined>>(_decoder);
			});

			test("literal value follows the declared output", () => {
				const inferred = <T extends Primitive>(
					key: T,
				): Decoder<{ foo: T | undefined }> =>
					object<{ foo: T | undefined }>({ foo: optional(literal(key)) });

				expectTypeOf<ReturnType<typeof inferred<string>>>().toEqualTypeOf<
					Decoder<{ foo: string | undefined }>
				>();
			});

			test("input and output differ", () => {
				const inferred = <In, Out>(
					decoder: Decoder<In, Out>,
				): Decoder<In | undefined, Out | undefined> => optional(decoder);

				expectTypeOf<
					ReturnType<typeof inferred<string, number>>
				>().toEqualTypeOf<Decoder<string | undefined, number | undefined>>();
			});
		});

		describe("async", () => {
			test("fixed", () => {
				const _decoder = optional<Promise<number>>(
					number().andThen((value) => {
						return new Promise<Decoder<number>>((resolve) =>
							resolve(succeed(value)),
						);
					}),
				);

				expectTypeOf<
					StandardSchemaV1.InferInput<typeof _decoder>
				>().toEqualTypeOf<Promise<number | undefined>>();
				expectTypeOf<Infer<typeof _decoder>>().toEqualTypeOf<
					Promise<number | undefined>
				>();
			});

			test("complement", () => {
				const _decoder = optional(
					number().andThen((value) => {
						return new Promise<Decoder<number>>((resolve) =>
							resolve(succeed(value)),
						);
					}),
				);

				expectTypeOf<
					StandardSchemaV1.InferInput<typeof _decoder>
				>().toEqualTypeOf<number | undefined>();
				expectTypeOf<Infer<typeof _decoder>>().toEqualTypeOf<
					Promise<number | undefined>
				>();
			});
		});

		test("input follows the inner decoder and output follows its result", () => {
			const mapped = optional(string().map((value) => value.length));
			const chained = optional(string().andThen(() => succeed(1)));

			expectTypeOf<StandardSchemaV1.InferInput<typeof mapped>>().toEqualTypeOf<
				string | undefined
			>();
			expectTypeOf<Infer<typeof mapped>>().toEqualTypeOf<number | undefined>();
			expectTypeOf<StandardSchemaV1.InferInput<typeof chained>>().toEqualTypeOf<
				string | undefined
			>();
			expectTypeOf<Infer<typeof chained>>().toEqualTypeOf<number | undefined>();
		});

		test("follows a declared input and output", () => {
			const decoded = optional<string, number>(
				string().map((value) => value.length),
			);
			const withNull = optional<null | string, number>(
				string().map((value) => value.length),
			);

			expectTypeOf<StandardSchemaV1.InferInput<typeof decoded>>().toEqualTypeOf<
				string | undefined
			>();
			expectTypeOf<Infer<typeof decoded>>().toEqualTypeOf<number | undefined>();
			expectTypeOf<
				StandardSchemaV1.InferInput<typeof withNull>
			>().toEqualTypeOf<null | string | undefined>();
			expectTypeOf<Infer<typeof withNull>>().toEqualTypeOf<
				number | undefined
			>();

			optional<string, number>(
				// @ts-expect-error number decoder does not accept the string input
				number(),
			);

			optional<string, number>(
				// @ts-expect-error string decoder outputs string, not number
				string(),
			);
		});

		test("unknown input accepts any value and checks the output", () => {
			const decoded = optional<unknown, number>(
				string().map((value) => value.length),
			);

			expectTypeOf<
				StandardSchemaV1.InferInput<typeof decoded>
			>().toEqualTypeOf<unknown>();
			expectTypeOf<Infer<typeof decoded>>().toEqualTypeOf<number | undefined>();

			optional<unknown, number>(
				// @ts-expect-error string decoder outputs string, not number
				string(),
			);
		});

		test("async output stays a promise of the value or undefined", () => {
			const decoded = optional<string, Promise<number>>(
				string().map((value) => Promise.resolve(value.length)),
			);

			expectTypeOf<StandardSchemaV1.InferInput<typeof decoded>>().toEqualTypeOf<
				string | undefined
			>();
			expectTypeOf<Infer<typeof decoded>>().toEqualTypeOf<
				Promise<number | undefined>
			>();
		});
	});

	describe("record", () => {
		test("fixed", () => {
			const _decoder = record(string(), number());

			expectTypeOf<Infer<typeof _decoder>>().toEqualTypeOf<
				Record<string, number>
			>();
			assertType<Decoder<Record<string, number>>>(_decoder);
		});

		test("complement", () => {
			const _decoder = record(string(), number());

			expectTypeOf<Infer<typeof _decoder>>().toEqualTypeOf<
				Record<string, number>
			>();
			assertType<Decoder<Record<string, number>>>(_decoder);
		});

		test("literal keys", () => {
			const _decoder = record(union(literal("a"), literal("b")), number());

			expectTypeOf<
				StandardSchemaV1.InferInput<typeof _decoder>
			>().toEqualTypeOf<Record<"a" | "b", number>>();
			expectTypeOf<Infer<typeof _decoder>>().toEqualTypeOf<
				Record<"a" | "b", number>
			>();
			assertType<Decoder<Record<"a" | "b", number>>>(_decoder);
		});

		test("key input and output can differ", () => {
			const _decoder = record(
				string().map((key) => key.length),
				number(),
			);

			expectTypeOf<
				StandardSchemaV1.InferInput<typeof _decoder>
			>().toEqualTypeOf<Record<string, number>>();
			expectTypeOf<Infer<typeof _decoder>>().toEqualTypeOf<
				Record<number, number>
			>();
		});

		test("has promise", () => {
			const _decoder = record(
				string(),
				number().andThen(() => {
					return new Promise<Decoder<number>>((resolve) => resolve(int()));
				}),
			);

			expectTypeOf<Infer<typeof _decoder>>().toEqualTypeOf<
				Promise<Record<string, number>>
			>();
		});

		test("has promise from key", () => {
			const _decoder = record(
				string().andThen(() => {
					return new Promise<Decoder<string>>((resolve) => resolve(string()));
				}),
				number(),
			);

			expectTypeOf<
				StandardSchemaV1.InferInput<typeof _decoder>
			>().toEqualTypeOf<Record<string, number>>();
			expectTypeOf<Infer<typeof _decoder>>().toEqualTypeOf<
				Promise<Record<string, number>>
			>();
		});

		test("literal value follows the declared record", () => {
			const inferred = <T extends Primitive>(
				key: T,
			): Decoder<{ foo: Record<string, T> }> =>
				object<{ foo: Record<string, T> }>({
					foo: record(string(), literal(key)),
				});

			expectTypeOf<ReturnType<typeof inferred<string>>>().toEqualTypeOf<
				Decoder<{ foo: Record<string, string> }>
			>();
		});

		test("literal key follows the declared record", () => {
			const inferred = <T extends string>(
				key: T,
			): Decoder<{ foo: Record<T, number> }> =>
				object<{ foo: Record<T, number> }>({
					foo: record(literal(key), number()),
				});

			expectTypeOf<ReturnType<typeof inferred<"a">>>().toEqualTypeOf<
				Decoder<{ foo: Record<"a", number> }>
			>();
		});

		test("key decoder output must be a property key", () => {
			expectTypeOf<Parameters<typeof record>[0]>().toEqualTypeOf<
				Decoder<unknown, Awaitable<PropertyKey>>
			>();
			expectTypeOf(string()).toExtend<Parameters<typeof record>[0]>();
			expectTypeOf(string().map((key) => key.length)).toExtend<
				Parameters<typeof record>[0]
			>();
			expectTypeOf(boolean()).not.toExtend<Parameters<typeof record>[0]>();
			expectTypeOf(string().map(() => true)).not.toExtend<
				Parameters<typeof record>[0]
			>();
		});
	});

	describe("string", () => {
		test("sync", () => {
			const _decoder = string();

			expectTypeOf<Infer<typeof _decoder>>().toEqualTypeOf<string>();
			assertType<Decoder<string>>(_decoder);
		});

		test("promise", () => {
			const _decoder = string().andThen((value) => {
				return new Promise<Decoder<string>>((resolve) =>
					resolve(succeed(value)),
				);
			});

			expectTypeOf<Infer<typeof _decoder>>().toEqualTypeOf<Promise<string>>();
		});
	});

	describe("tuple", () => {
		test("fixed", () => {
			const _decoder = tuple<["foo", "bar"]>(literal("foo"), literal("bar"));

			expectTypeOf<Infer<typeof _decoder>>().toEqualTypeOf<["foo", "bar"]>();

			assertType<Decoder<["foo", "bar"]>>(_decoder);
		});

		test("complement", () => {
			const _decoder = tuple(literal("foo"), literal("bar"));

			expectTypeOf<Infer<typeof _decoder>>().toEqualTypeOf<["foo", "bar"]>();
			assertType<Decoder<["foo", "bar"]>>(_decoder);
		});

		test("generic", () => {
			const fixed = <T>(decoder: Decoder<T>) =>
				tuple<[T, "foo"]>(decoder, literal("foo"));
			const inferred = <T>(decoder: Decoder<T>): Decoder<[T, "foo"]> =>
				tuple(decoder, literal("foo"));

			expectTypeOf<ReturnType<typeof fixed<number>>>().toEqualTypeOf<
				Decoder<[number, "foo"]>
			>();
			expectTypeOf<ReturnType<typeof inferred<number>>>().toEqualTypeOf<
				Decoder<[number, "foo"]>
			>();
		});

		test("input and output differ", () => {
			const inferred = <In, Out>(
				decoder: Decoder<In, Out>,
			): Decoder<[In], [Out]> => tuple(decoder);

			expectTypeOf<ReturnType<typeof inferred<string, number>>>().toEqualTypeOf<
				Decoder<[string], [number]>
			>();
		});

		test("second element keeps separate input and output", () => {
			const inferred = <In, Out>(
				decoder: Decoder<In, Out>,
			): Decoder<[In, "foo"], [Out, "foo"]> => tuple(decoder, literal("foo"));

			expectTypeOf<ReturnType<typeof inferred<string, number>>>().toEqualTypeOf<
				Decoder<[string, "foo"], [number, "foo"]>
			>();
		});

		test("two elements keep separate input and output", () => {
			const inferred = <A, B, C, D>(
				left: Decoder<A, B>,
				right: Decoder<C, D>,
			): Decoder<[A, C], [B, D]> => tuple(left, right);

			expectTypeOf<
				ReturnType<typeof inferred<string, number, boolean, bigint>>
			>().toEqualTypeOf<Decoder<[string, boolean], [number, bigint]>>();
		});

		test("literal element follows the declared tuple", () => {
			const inferred = <T extends Primitive>(key: T): Decoder<{ foo: [T] }> =>
				object<{ foo: [T] }>({ foo: tuple(literal(key)) });

			expectTypeOf<ReturnType<typeof inferred<string>>>().toEqualTypeOf<
				Decoder<{ foo: [string] }>
			>();
		});

		test("literal pair follows the declared tuple", () => {
			const inferred = <T extends Primitive>(
				key: T,
			): Decoder<{ foo: [T, T] }> =>
				object<{ foo: [T, T] }>({
					foo: tuple(literal(key), literal(key)),
				});

			expectTypeOf<ReturnType<typeof inferred<string>>>().toEqualTypeOf<
				Decoder<{ foo: [string, string] }>
			>();
		});

		test("has promise", () => {
			const _decoder = tuple(
				literal("foo").andThen((value) => {
					return new Promise<Decoder<"foo">>((resolve) =>
						resolve(succeed(value)),
					);
				}),
				literal("bar"),
			);

			expectTypeOf<Infer<typeof _decoder>>().toEqualTypeOf<
				Promise<["foo", "bar"]>
			>();
		});
	});

	describe("union", () => {
		test("fixed", () => {
			const _decoder = union(literal("foo"), literal("bar"));

			expectTypeOf<Infer<typeof _decoder>>().toEqualTypeOf<"bar" | "foo">();
			assertType<Decoder<"bar" | "foo">>(_decoder);
		});

		test("complement", () => {
			const _decoder = union(literal("bar"), literal("foo"));

			expectTypeOf<Infer<typeof _decoder>>().toEqualTypeOf<"bar" | "foo">();
			assertType<Decoder<"bar" | "foo">>(_decoder);
		});

		test("generic", () => {
			const fixed = <T>(decoder: Decoder<T>) =>
				union<"foo" | T>(literal("foo"), decoder);
			const inferred = <T>(decoder: Decoder<T>): Decoder<"foo" | T> =>
				union(decoder, literal("foo"));

			expectTypeOf<ReturnType<typeof fixed<number>>>().toEqualTypeOf<
				Decoder<"foo" | number>
			>();
			expectTypeOf<ReturnType<typeof inferred<number>>>().toEqualTypeOf<
				Decoder<"foo" | number>
			>();
		});

		test("input and output differ", () => {
			const inferred = <In, Out>(
				decoder: Decoder<In, Out>,
			): Decoder<"foo" | In, "foo" | Out> => union(literal("foo"), decoder);

			expectTypeOf<
				ReturnType<typeof inferred<string & {}, number>>
			>().toEqualTypeOf<Decoder<"foo" | (string & {}), "foo" | number>>();
		});

		test("split decoder comes first", () => {
			const inferred = <In, Out>(
				decoder: Decoder<In, Out>,
			): Decoder<"foo" | In, "foo" | Out> => union(decoder, literal("foo"));

			expectTypeOf<
				ReturnType<typeof inferred<string & {}, number>>
			>().toEqualTypeOf<Decoder<"foo" | (string & {}), "foo" | number>>();
		});

		test("literal member follows the declared union", () => {
			const inferred = <T extends Primitive>(
				key: T,
			): Decoder<{ foo: "x" | T }> =>
				object<{ foo: "x" | T }>({
					foo: union(literal(key), literal("x")),
				});

			expectTypeOf<ReturnType<typeof inferred<string>>>().toEqualTypeOf<
				Decoder<{ foo: string }>
			>();
		});

		test("has promise", () => {
			const _decoder = union(
				literal("bar").andThen((value) => {
					return new Promise<Decoder<"bar">>((resolve) =>
						resolve(succeed(value)),
					);
				}),
				literal("foo"),
			);

			expectTypeOf<Infer<typeof _decoder>>().toEqualTypeOf<
				Promise<"bar" | "foo">
			>();
		});

		test("nested union flattens issues", () => {
			type UnionIssue = Issue<"union", "issue.invalidUnion", undefined>;
			type LiteralIssue<Expected extends string> = Issues<
				Issue<
					"literal",
					"issue.unexpectedValue",
					{ expected: Expected; received: Primitive }
				>
			>;

			type NestedUnionIssues = UnionDecodeIssues<
				[
					Decoder<"foo", "foo", LiteralIssue<"foo">>,
					Decoder<
						"bar" | "baz",
						"bar" | "baz",
						UnionDecodeIssues<
							[
								Decoder<"bar", "bar", LiteralIssue<"bar">>,
								Decoder<"baz", "baz", LiteralIssue<"baz">>,
							],
							UnionIssue
						>
					>,
				],
				UnionIssue
			>;

			type FlatUnionIssues = UnionDecodeIssues<
				[
					Decoder<"foo", "foo", LiteralIssue<"foo">>,
					Decoder<"bar", "bar", LiteralIssue<"bar">>,
					Decoder<"baz", "baz", LiteralIssue<"baz">>,
				],
				UnionIssue
			>;

			type NestedExtendsFlat = NestedUnionIssues extends FlatUnionIssues
				? true
				: false;
			type FlatExtendsNested = FlatUnionIssues extends NestedUnionIssues
				? true
				: false;

			expectTypeOf<NestedExtendsFlat>().toEqualTypeOf<true>();
			expectTypeOf<FlatExtendsNested>().toEqualTypeOf<true>();
		});
	});

	describe("decoder method", () => {
		describe("andThen", () => {
			test("fixed", () => {
				const _decoder = value().andThen<number>(() => int());

				expectTypeOf<Infer<typeof _decoder>>().toEqualTypeOf<number>();
			});

			test("complement", () => {
				const _decoder = value().andThen(() => int());

				expectTypeOf<Infer<typeof _decoder>>().toEqualTypeOf<number>();
			});

			test("promise", () => {
				const _decoder = value().andThen(() => {
					return new Promise<Decoder<number>>((resolve) => resolve(int()));
				});

				expectTypeOf<Infer<typeof _decoder>>().toEqualTypeOf<Promise<number>>();
			});

			test("keeps the standard schema input and replaces the output", () => {
				const _decoder = string().andThen((value) => succeed(value.length));

				expectTypeOf<
					StandardSchemaV1.InferInput<typeof _decoder>
				>().toEqualTypeOf<string>();
				expectTypeOf<
					StandardSchemaV1.InferOutput<typeof _decoder>
				>().toEqualTypeOf<number>();
			});

			test("async output is the awaited value", () => {
				const _decoder = string().andThen((value) => {
					return new Promise<Decoder<number>>((resolve) =>
						resolve(succeed(value.length)),
					);
				});

				expectTypeOf<
					StandardSchemaV1.InferInput<typeof _decoder>
				>().toEqualTypeOf<string>();
				expectTypeOf<
					StandardSchemaV1.InferOutput<typeof _decoder>
				>().toEqualTypeOf<number>();
			});

			test("accepts a next decoder whose input and output differ", () => {
				const _decoder = string().andThen((value) =>
					string().map(() => value.length),
				);

				expectTypeOf<
					StandardSchemaV1.InferInput<typeof _decoder>
				>().toEqualTypeOf<string>();
				expectTypeOf<Infer<typeof _decoder>>().toEqualTypeOf<number>();
				expectTypeOf<
					StandardSchemaV1.InferOutput<typeof _decoder>
				>().toEqualTypeOf<number>();
			});

			test("async next decoder keeps its own output", () => {
				const _decoder = string().andThen((value) =>
					Promise.resolve(string().map(() => value.length)),
				);

				expectTypeOf<
					StandardSchemaV1.InferInput<typeof _decoder>
				>().toEqualTypeOf<string>();
				expectTypeOf<Infer<typeof _decoder>>().toEqualTypeOf<Promise<number>>();
				expectTypeOf<
					StandardSchemaV1.InferOutput<typeof _decoder>
				>().toEqualTypeOf<number>();
			});
		});

		describe("lazy", () => {
			test("keeps a decoder whose input and output differ", () => {
				const _decoder = lazy(() => string().map((value) => value.length));

				expectTypeOf<
					StandardSchemaV1.InferInput<typeof _decoder>
				>().toEqualTypeOf<string>();
				expectTypeOf<Infer<typeof _decoder>>().toEqualTypeOf<number>();
			});
		});

		describe("catch", () => {
			test("fixed", () => {
				const _decoder = int().catch<
					Issue<"custom", "Custom issue", undefined>
				>(() => {
					return {
						issues: createIssues("custom", "Custom issue"),
						ok: false,
					};
				});

				expectTypeOf<Infer<typeof _decoder>>().toEqualTypeOf<number>();
			});

			test("complement", () => {
				const _decoder = int().catch(() => {
					return {
						issues: createIssues("custom", "Custom issue"),
						ok: false,
					};
				});

				expectTypeOf<Infer<typeof _decoder>>().toEqualTypeOf<number>();
			});
		});

		describe("map", () => {
			test("fixed", () => {
				const _decoder = string().map<number>((value) => Number(value));

				expectTypeOf<Infer<typeof _decoder>>().toEqualTypeOf<number>();
			});

			test("complement", () => {
				const _decoder = string().map((value) => Number(value));

				expectTypeOf<Infer<typeof _decoder>>().toEqualTypeOf<number>();
			});

			test("promise", () => {
				const _decoder = string().map((value) => {
					return new Promise<number>((resolve) => resolve(Number(value)));
				});

				expectTypeOf<Infer<typeof _decoder>>().toEqualTypeOf<Promise<number>>();
			});

			test("keeps the standard schema input and replaces the output", () => {
				const _decoder = string().map((value) => value.length);

				expectTypeOf<
					StandardSchemaV1.InferInput<typeof _decoder>
				>().toEqualTypeOf<string>();
				expectTypeOf<
					StandardSchemaV1.InferOutput<typeof _decoder>
				>().toEqualTypeOf<number>();
			});

			test("async output is the awaited value", () => {
				const _decoder = string().map((value) => {
					return new Promise<number>((resolve) => resolve(value.length));
				});

				expectTypeOf<
					StandardSchemaV1.InferInput<typeof _decoder>
				>().toEqualTypeOf<string>();
				expectTypeOf<
					StandardSchemaV1.InferOutput<typeof _decoder>
				>().toEqualTypeOf<number>();
			});
		});
	});
});
