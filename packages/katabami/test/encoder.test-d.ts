import { assertType, describe, expectTypeOf, test } from "vitest";
import {
	type Encoder,
	type Infer,
	type Issue,
	type Issues,
	type Primitive,
	type Resolved,
	type StandardSchemaV1,
	createIssues,
	decoder,
	encoder,
} from "../src";

describe("Encoder", () => {
	test("string input and output are string", () => {
		const encoded = encoder.string();

		expectTypeOf<Infer<typeof encoded>>().toEqualTypeOf<string>();
		expectTypeOf<
			Parameters<typeof encoded.encodeValue>[0]
		>().toEqualTypeOf<string>();
		assertType<Encoder<string>>(encoded);
		expectTypeOf(encoded).toExtend<StandardSchemaV1<string>>();
	});

	test("standard schema keeps input and resolves output", () => {
		const mapped = encoder.string().map((value) => value.length);
		const asyncMapped = encoder.string().map(async (value) => value.length);

		expectTypeOf<
			StandardSchemaV1.InferInput<typeof mapped>
		>().toEqualTypeOf<string>();
		expectTypeOf<
			StandardSchemaV1.InferOutput<typeof mapped>
		>().toEqualTypeOf<number>();
		expectTypeOf<Infer<typeof asyncMapped>>().toEqualTypeOf<Promise<number>>();
		expectTypeOf<
			StandardSchemaV1.InferOutput<typeof asyncMapped>
		>().toEqualTypeOf<number>();
	});

	test("is assignable to Encoder", () => {
		assertType<Encoder<number[]>>(encoder.array(encoder.number()));
		assertType<Encoder<unknown, string>>(
			encoder.at(["foo", "bar"], encoder.string()),
		);
		assertType<Encoder<boolean>>(encoder.boolean());
		assertType<Encoder<unknown, never>>(encoder.failed());
		assertType<Encoder<unknown, string>>(
			encoder.field("foo", encoder.string()),
		);
		assertType<Encoder<unknown, string>>(encoder.index(0, encoder.string()));
		assertType<Encoder<number>>(encoder.int());
		assertType<Encoder<"foo">>(encoder.literal("foo"));
		assertType<Encoder<null>>(encoder.literal(null));
		assertType<Encoder<null | number>>(encoder.nullable(encoder.number()));
		assertType<Encoder<number>>(encoder.number());
		assertType<
			Encoder<
				{ num: number; optionalStr?: null | string },
				{ num: number; optionalStr: string | undefined }
			>
		>(
			encoder.object({
				num: encoder.number(),
				optionalStr: encoder.optional(encoder.string()),
			}),
		);
		assertType<Encoder<[number, ...number[]]>>(
			encoder.oneOrMore(encoder.number()),
		);
		assertType<Encoder<null | number | undefined, number | undefined>>(
			encoder.optional(encoder.number()),
		);
		assertType<Encoder<Record<string, number>>>(
			encoder.record(encoder.string(), encoder.number()),
		);
		assertType<Encoder<Record<"a" | "b", number>>>(
			encoder.record(
				encoder.union(encoder.literal("a"), encoder.literal("b")),
				encoder.number(),
			),
		);
		assertType<Encoder<["foo", "bar"]>>(
			encoder.tuple(encoder.literal("foo"), encoder.literal("bar")),
		);
		assertType<Encoder<"bar" | "foo">>(
			encoder.union(encoder.literal("foo"), encoder.literal("bar")),
		);
	});

	test("literal keeps a generic key", () => {
		const inferred = <Out>(key: keyof Out): Encoder<keyof Out> =>
			encoder.literal(key);

		expectTypeOf<ReturnType<typeof inferred<{ b: number }>>>().toEqualTypeOf<
			Encoder<"b">
		>();
	});

	test("object follows a declared input and output", () => {
		const user = encoder.object<
			{ age: number; name: string },
			{ age: string; name: string }
		>({
			age: encoder.value<number>().map((value) => value.toString()),
			name: encoder.value<string>(),
		});

		expectTypeOf<Parameters<typeof user.encodeValue>[0]>().toEqualTypeOf<{
			age: number;
			name: string;
		}>();
		expectTypeOf<Infer<typeof user>>().toEqualTypeOf<{
			age: string;
			name: string;
		}>();

		encoder.object<
			{ age: number; name: string },
			{ age: string; name: string }
		>({
			age: encoder.value<number>().map((value) => value.toString()),
			// @ts-expect-error number encoder does not accept the string name
			name: encoder.value<number>(),
		});

		encoder.object<
			{ age: number; name: string },
			{ age: string; name: string }
		>({
			// @ts-expect-error age encoder outputs number, not string
			age: encoder.value<number>(),
			name: encoder.value<string>(),
		});
	});

	test("object input follows field encoders", () => {
		const user = encoder.object({
			age: encoder.int(),
			name: encoder.string(),
			nickname: encoder.optional(encoder.string()),
		});
		const mapped = encoder.object({
			foo: encoder.string().map((value) => value.length),
		});
		const chained: Encoder<{ foo: string }, { foo: number }> = encoder.object({
			foo: encoder.string().andThen(() => encoder.succeed(1)),
		});

		expectTypeOf<Parameters<typeof user.encodeValue>[0]>().toEqualTypeOf<{
			age: number;
			name: string;
			nickname?: null | string;
		}>();
		expectTypeOf<Infer<typeof user>>().toEqualTypeOf<{
			age: number;
			name: string;
			nickname: string | undefined;
		}>();
		expectTypeOf<Parameters<typeof mapped.encodeValue>[0]>().toEqualTypeOf<{
			foo: string;
		}>();
		expectTypeOf<Infer<typeof mapped>>().toEqualTypeOf<{ foo: number }>();
		expectTypeOf<Parameters<typeof chained.encodeValue>[0]>().toEqualTypeOf<{
			foo: string;
		}>();
		expectTypeOf<Infer<typeof chained>>().toEqualTypeOf<{ foo: number }>();
		assertType<
			Encoder<
				{ age: number; name: string; nickname?: null | string },
				{
					age: number;
					name: string;
					nickname: string | undefined;
				}
			>
		>(user);
		assertType<Encoder<{ foo: string }, { foo: number }>>(mapped);
		assertType<Encoder<{ foo: string }, { foo: number }>>(chained);
	});

	test("optional object with a required field keeps null", () => {
		const encoded = encoder.object({
			foo: encoder.optional(encoder.object({ a: encoder.string() })),
		});

		expectTypeOf<Parameters<typeof encoded.encodeValue>[0]>().toEqualTypeOf<{
			foo?: { a: string } | null;
		}>();
		expectTypeOf<Infer<typeof encoded>>().toEqualTypeOf<{
			foo: { a: string } | undefined;
		}>();
	});

	test("array, tuple, and union keep each encoder input and output", () => {
		const items = encoder.array(encoder.string().map((value) => value.length));
		const pair = encoder.tuple(
			encoder.string().map((value) => value.length),
			encoder.boolean(),
		);
		const choice = encoder.union(
			encoder.string().map((value) => value.length),
			encoder.boolean(),
		);
		const head = encoder.oneOrMore(
			encoder.string().map((value) => value.length),
		);

		expectTypeOf<Parameters<typeof items.encodeValue>[0]>().toEqualTypeOf<
			string[]
		>();
		expectTypeOf<Infer<typeof items>>().toEqualTypeOf<number[]>();
		expectTypeOf<Parameters<typeof pair.encodeValue>[0]>().toEqualTypeOf<
			[string, boolean]
		>();
		expectTypeOf<Infer<typeof pair>>().toEqualTypeOf<[number, boolean]>();
		expectTypeOf<Parameters<typeof choice.encodeValue>[0]>().toEqualTypeOf<
			boolean | string
		>();
		expectTypeOf<Infer<typeof choice>>().toEqualTypeOf<boolean | number>();
		expectTypeOf<Parameters<typeof head.encodeValue>[0]>().toEqualTypeOf<
			[string, ...string[]]
		>();
		expectTypeOf<Infer<typeof head>>().toEqualTypeOf<[number, ...number[]]>();
		assertType<Encoder<string[], number[]>>(items);
		assertType<Encoder<[string, boolean], [number, boolean]>>(pair);
		assertType<Encoder<boolean | string, boolean | number>>(choice);
		assertType<Encoder<[string, ...string[]], [number, ...number[]]>>(head);

		const optionalLength = encoder.optional(
			encoder.string().map((value) => value.length),
		);
		const nullableLength = encoder.nullable(
			encoder.string().map((value) => value.length),
		);
		const lazyLength = encoder.lazy(() =>
			encoder.string().map((value) => value.length),
		);
		const asyncObject = encoder.object({
			foo: encoder.string().map((value) => Promise.resolve(value.length)),
		});

		expectTypeOf<
			Parameters<typeof optionalLength.encodeValue>[0]
		>().toEqualTypeOf<null | string | undefined>();
		expectTypeOf<Infer<typeof optionalLength>>().toEqualTypeOf<
			number | undefined
		>();
		expectTypeOf<
			Parameters<typeof nullableLength.encodeValue>[0]
		>().toEqualTypeOf<null | string>();
		expectTypeOf<Infer<typeof nullableLength>>().toEqualTypeOf<null | number>();
		expectTypeOf<
			Parameters<typeof lazyLength.encodeValue>[0]
		>().toEqualTypeOf<string>();
		expectTypeOf<Infer<typeof lazyLength>>().toEqualTypeOf<number>();
		expectTypeOf<
			Parameters<typeof asyncObject.encodeValue>[0]
		>().toEqualTypeOf<{
			foo: string;
		}>();
		expectTypeOf<Infer<typeof asyncObject>>().toEqualTypeOf<
			Promise<{ foo: number }>
		>();
		assertType<Encoder<null | string | undefined, number | undefined>>(
			optionalLength,
		);
		assertType<Encoder<null | string, null | number>>(nullableLength);
		assertType<Encoder<string, number>>(lazyLength);
		assertType<Encoder<{ foo: string }, Promise<{ foo: number }>>>(asyncObject);
	});

	test("array of a union keeps mixed elements", () => {
		const items = encoder.array(
			encoder.union(encoder.string(), encoder.number()),
		);

		expectTypeOf<Parameters<typeof items.encodeValue>[0]>().toEqualTypeOf<
			Array<number | string>
		>();
		expectTypeOf<Infer<typeof items>>().toEqualTypeOf<Array<number | string>>();
		assertType<Encoder<Array<number | string>, Array<number | string>>>(items);
	});

	test("optional follows a declared input and output", () => {
		const encoded = encoder.optional<string, number>(
			encoder.string().map((value) => value.length),
		);
		const withNull = encoder.optional<null | string, number>(
			encoder.string().map((value) => value.length),
		);

		expectTypeOf<Parameters<typeof encoded.encodeValue>[0]>().toEqualTypeOf<
			null | string | undefined
		>();
		expectTypeOf<Infer<typeof encoded>>().toEqualTypeOf<number | undefined>();
		expectTypeOf<Parameters<typeof withNull.encodeValue>[0]>().toEqualTypeOf<
			null | string | undefined
		>();
		expectTypeOf<Infer<typeof withNull>>().toEqualTypeOf<number | undefined>();

		encoder.optional<string, number>(
			// @ts-expect-error number encoder does not accept the string input
			encoder.number(),
		);
		encoder.optional<string, number>(
			// @ts-expect-error string encoder outputs string, not number
			encoder.string(),
		);
	});

	test("optional unknown input accepts any value and checks the output", () => {
		const encoded = encoder.optional<unknown, number>(
			encoder.string().map((value) => value.length),
		);

		expectTypeOf<
			Parameters<typeof encoded.encodeValue>[0]
		>().toEqualTypeOf<unknown>();
		expectTypeOf<Infer<typeof encoded>>().toEqualTypeOf<number | undefined>();

		encoder.optional<unknown, number>(
			// @ts-expect-error string encoder outputs string, not number
			encoder.string(),
		);
	});

	test("optional async output stays a promise of the value or undefined", () => {
		const encoded = encoder.optional<string, Promise<number>>(
			encoder.string().map((value) => Promise.resolve(value.length)),
		);

		expectTypeOf<Parameters<typeof encoded.encodeValue>[0]>().toEqualTypeOf<
			null | string | undefined
		>();
		expectTypeOf<Infer<typeof encoded>>().toEqualTypeOf<
			Promise<number | undefined>
		>();
	});

	test("index and at use the input type when the inner encoder is omitted", () => {
		const first = encoder.index<[string, number]>()(0);
		const name = encoder.field<{ name: string }>()("name");
		const nested = encoder.at<{ person: { name: string } }>()([
			"person",
			"name",
		]);

		expectTypeOf<Infer<typeof first>>().toEqualTypeOf<string>();
		expectTypeOf<Infer<typeof name>>().toEqualTypeOf<string>();
		expectTypeOf<Infer<typeof nested>>().toEqualTypeOf<string>();
		expectTypeOf<Parameters<typeof first.encodeValue>[0]>().toEqualTypeOf<
			[string, number]
		>();
		assertType<Encoder<[string, number], string>>(first);
		assertType<Encoder<{ name: string }, string>>(name);
		assertType<Encoder<{ person: { name: string } }, string>>(nested);
	});

	test("field, index, and at follow a declared input and output", () => {
		const age = encoder.field<{ age: number; name: string }, string>(
			"age",
			encoder.int().map((value) => value.toString()),
		);
		const name = encoder.field<{ name: string }, string>("name");
		const first = encoder.index<[string, number], string>(0, encoder.string());
		const second = encoder.index<[string, number], number>(1);
		const nested = encoder.at<{ person: { name: string } }, string>(
			["person", "name"],
			encoder.string(),
		);
		const nestedName = encoder.at<{ person: { name: string } }, string>([
			"person",
			"name",
		]);

		expectTypeOf<Parameters<typeof age.encodeValue>[0]>().toEqualTypeOf<{
			age: number;
			name: string;
		}>();
		expectTypeOf<Infer<typeof age>>().toEqualTypeOf<string>();
		expectTypeOf<Infer<typeof name>>().toEqualTypeOf<string>();
		expectTypeOf<Parameters<typeof first.encodeValue>[0]>().toEqualTypeOf<
			[string, number]
		>();
		expectTypeOf<Infer<typeof first>>().toEqualTypeOf<string>();
		expectTypeOf<Infer<typeof second>>().toEqualTypeOf<number>();
		expectTypeOf<Infer<typeof nested>>().toEqualTypeOf<string>();
		expectTypeOf<Infer<typeof nestedName>>().toEqualTypeOf<string>();
		assertType<Encoder<{ age: number; name: string }, string>>(age);
		assertType<Encoder<{ name: string }, string>>(name);
		assertType<Encoder<[string, number], string>>(first);
		assertType<Encoder<[string, number], number>>(second);
		assertType<Encoder<{ person: { name: string } }, string>>(nested);
		assertType<Encoder<{ person: { name: string } }, string>>(nestedName);

		// @ts-expect-error number encoder does not accept the string field
		encoder.field<{ name: string }, string>("name", encoder.int());
		// @ts-expect-error age encoder outputs number, not string
		encoder.field<{ age: number }, string>("age", encoder.int());
		// @ts-expect-error the name field is a string
		encoder.field<{ name: string }, number>("name");
		// @ts-expect-error number encoder does not accept the string at index 0
		encoder.index<[string, number], string>(0, encoder.int());
		// @ts-expect-error string encoder does not accept the number at index 1
		encoder.index<[string, number], string>(1, encoder.string());
		encoder.at<{ person: { name: string } }, string>(
			// @ts-expect-error number encoder does not accept the nested string
			["person", "name"],
			encoder.int(),
		);
		// @ts-expect-error the nested name is a string
		encoder.at<{ person: { name: string } }, number>(["person", "name"]);
	});

	test("index rejects an inner encoder that does not accept the element", () => {
		encoder.index<[string, number]>()(0, encoder.string());

		// @ts-expect-error number encoder does not accept the string at index 0
		encoder.index<[string, number]>()(0, encoder.int());
	});

	test("andThen accepts an encoder whose input and output differ", () => {
		const encoded = encoder
			.string()
			.andThen((value) => encoder.string().map(() => value.length));

		expectTypeOf<
			Parameters<typeof encoded.encodeValue>[0]
		>().toEqualTypeOf<string>();
		expectTypeOf<Infer<typeof encoded>>().toEqualTypeOf<number>();
		assertType<Encoder<string, number>>(encoded);
	});

	test("async andThen keeps the next encoder output", () => {
		const encoded = encoder
			.string()
			.andThen((value) =>
				Promise.resolve(encoder.string().map(() => value.length)),
			);

		expectTypeOf<
			Parameters<typeof encoded.encodeValue>[0]
		>().toEqualTypeOf<string>();
		expectTypeOf<Infer<typeof encoded>>().toEqualTypeOf<Promise<number>>();
	});

	test("map keeps the input and changes the output", () => {
		const length = encoder.string().map((value) => value.length);

		expectTypeOf<Infer<typeof length>>().toEqualTypeOf<number>();
		expectTypeOf<
			Parameters<typeof length.encodeValue>[0]
		>().toEqualTypeOf<string>();
		assertType<Encoder<string, number>>(length);
	});

	test("from uses the decoder input and output", () => {
		const decoded = decoder.string();
		const encoded = encoder.from(decoded);
		const mapped = encoder.from(decoder.string().map((value) => value.length));
		const lazyDecoded = decoder.lazy(async () => decoder.string());
		const lazyEncoded = encoder.from(lazyDecoded);

		expectTypeOf<
			Parameters<typeof encoded.encodeValue>[0]
		>().toEqualTypeOf<string>();
		expectTypeOf<Infer<typeof encoded>>().toEqualTypeOf<
			Infer<typeof decoded>
		>();
		expectTypeOf<
			Parameters<typeof mapped.encodeValue>[0]
		>().toEqualTypeOf<string>();
		expectTypeOf<Infer<typeof mapped>>().toEqualTypeOf<number>();
		expectTypeOf(encoded.getInputSchema()).toEqualTypeOf(
			decoded.getInputSchema(),
		);
		expectTypeOf<
			Parameters<typeof lazyEncoded.encodeValue>[0]
		>().toEqualTypeOf<string>();
		expectTypeOf<Infer<typeof lazyEncoded>>().toEqualTypeOf<
			Infer<typeof lazyDecoded>
		>();
		expectTypeOf(lazyEncoded.getInputSchema()).toEqualTypeOf(
			lazyDecoded.getInputSchema(),
		);

		const decodedObject = decoder.object({
			foo: decoder.string().map((value) => value.length),
		});
		const encodedObject = encoder.from(decodedObject);

		expectTypeOf<
			Parameters<typeof encodedObject.encodeValue>[0]
		>().toEqualTypeOf<{
			foo: string;
		}>();
		expectTypeOf<Infer<typeof encodedObject>>().toEqualTypeOf<{
			foo: number;
		}>();
		assertType<Encoder<string>>(encoded);
		assertType<Encoder<string, number>>(mapped);
		assertType<Encoder<{ foo: string }, { foo: number }>>(encodedObject);
	});

	test("unknown input accepts any value and checks the output", () => {
		const user = encoder.object<unknown, { name: string }>({
			name: encoder.string(),
		});
		const name = encoder.field<unknown, string>("name", encoder.string());
		const first = encoder.index<unknown, string>(0, encoder.string());
		const nested = encoder.at<unknown, string>(
			["person", "name"],
			encoder.string(),
		);
		const curried = encoder.index<unknown>()(0, encoder.string());

		expectTypeOf<
			Parameters<typeof user.encodeValue>[0]
		>().toEqualTypeOf<unknown>();
		expectTypeOf<Infer<typeof user>>().toEqualTypeOf<{ name: string }>();
		expectTypeOf<
			Parameters<typeof name.encodeValue>[0]
		>().toEqualTypeOf<unknown>();
		expectTypeOf<Infer<typeof name>>().toEqualTypeOf<string>();
		expectTypeOf<
			Parameters<typeof first.encodeValue>[0]
		>().toEqualTypeOf<unknown>();
		expectTypeOf<Infer<typeof first>>().toEqualTypeOf<string>();
		expectTypeOf<Infer<typeof nested>>().toEqualTypeOf<string>();
		expectTypeOf<Infer<typeof curried>>().toEqualTypeOf<string>();
		assertType<Encoder<unknown, { name: string }>>(user);
		assertType<Encoder<unknown, string>>(name);
		assertType<Encoder<unknown, string>>(first);
		assertType<Encoder<unknown, string>>(nested);
		assertType<Encoder<unknown, string>>(curried);

		encoder.object<unknown, { name: string }>({
			// @ts-expect-error int encoder outputs number, not string
			name: encoder.int(),
		});
		// @ts-expect-error int encoder outputs number, not string
		encoder.index<unknown, string>(0, encoder.int());
		// @ts-expect-error an unknown element is not known to be a string
		encoder.index<unknown, string>(0);
		// @ts-expect-error an unknown field is not known to be a string
		encoder.field<unknown, string>("name");
		// @ts-expect-error string is not an object input
		encoder.object<string, { name: string }>({
			name: encoder.string(),
		});

		const generic = <T extends { name: string }>() =>
			// @ts-expect-error int encoder does not accept the string field
			encoder.field<T, number>("name", encoder.int());

		return generic;
	});

	test("record key input and output can differ", () => {
		const encoded = encoder.record(
			encoder.string().map((key) => key.length),
			encoder.number(),
		);
		const asyncKey = encoder.record(
			encoder.string().map((key) => Promise.resolve(key.length)),
			encoder.number(),
		);

		expectTypeOf<Parameters<typeof encoded.encodeValue>[0]>().toEqualTypeOf<
			Record<string, number>
		>();
		expectTypeOf<Infer<typeof encoded>>().toEqualTypeOf<
			Record<number, number>
		>();
		assertType<Encoder<Record<string, number>, Record<number, number>>>(
			encoded,
		);
		expectTypeOf<Parameters<typeof asyncKey.encodeValue>[0]>().toEqualTypeOf<
			Record<string, number>
		>();
		expectTypeOf<Infer<typeof asyncKey>>().toEqualTypeOf<
			Promise<Record<number, number>>
		>();
		expectTypeOf(encoder.string().map((key) => key.length)).toExtend<
			Parameters<typeof encoder.record>[0]
		>();
		expectTypeOf(encoder.boolean()).not.toExtend<
			Parameters<typeof encoder.record>[0]
		>();
	});

	describe("generic", () => {
		const {
			array,
			literal,
			map,
			nullable,
			number,
			object,
			oneOrMore,
			optional,
			record,
			string,
			tuple,
			union,
		} = encoder;

		test("array", () => {
			const fixed = <T>(encoded: Encoder<T>) => array<T>(encoded);
			const inferred = <T>(encoded: Encoder<T>): Encoder<Array<T>> =>
				array(encoded);

			expectTypeOf<Infer<ReturnType<typeof fixed<number>>>>().toEqualTypeOf<
				Array<number>
			>();
			assertType<Encoder<Array<number>>>(fixed(number()));
			expectTypeOf<ReturnType<typeof inferred<number>>>().toEqualTypeOf<
				Encoder<Array<number>>
			>();
		});

		test("explicit element type accepts catch issues", () => {
			const caught = <T extends Primitive>(
				key: T,
			): Encoder<T, T, Issues<Issue<"literal", "issue.failedToEncode">>> =>
				literal(key).catch(() => {
					return {
						issues: createIssues("literal", "issue.failedToEncode"),
						ok: false,
					};
				});
			const inferred = <T extends Primitive>(key: T) => array<T>(caught(key));

			expectTypeOf<Infer<ReturnType<typeof inferred<string>>>>().toEqualTypeOf<
				Array<string>
			>();
		});

		test("array input and output differ", () => {
			const inferred = <In, Out>(
				encoded: Encoder<In, Out>,
			): Encoder<Array<In>, Array<Out>> => array(encoded);

			expectTypeOf<ReturnType<typeof inferred<string, number>>>().toEqualTypeOf<
				Encoder<Array<string>, Array<number>>
			>();
		});

		test("map", () => {
			const fixed = <T>(encoded: Encoder<T>) =>
				map<Resolved<T>, [Encoder<T>]>((value) => value, encoded);
			const inferred = <T>(encoded: Encoder<T>): Encoder<T> =>
				map((value) => value, encoded);

			expectTypeOf<ReturnType<typeof inferred<number>>>().toEqualTypeOf<
				Encoder<number>
			>();
			expectTypeOf<ReturnType<typeof fixed<number>>>().toEqualTypeOf<
				Encoder<number>
			>();
		});

		test("object", () => {
			const fixed = <T>(encoded: Encoder<T>) =>
				object<{ foo: T }>({ foo: encoded });
			const inferred = <T>(encoded: Encoder<T>): Encoder<{ foo: T }> =>
				object({ foo: encoded });

			expectTypeOf<ReturnType<typeof fixed<number>>>().toEqualTypeOf<
				Encoder<{ foo: number }>
			>();
			expectTypeOf<ReturnType<typeof inferred<number>>>().toEqualTypeOf<
				Encoder<{ foo: number }>
			>();
		});

		test("object input and output differ", () => {
			const inferred = <In, Out>(
				encoded: Encoder<In, Out>,
			): Encoder<{ foo: In }, { foo: Out }> => object({ foo: encoded });

			expectTypeOf<ReturnType<typeof inferred<string, number>>>().toEqualTypeOf<
				Encoder<{ foo: string }, { foo: number }>
			>();
		});

		test("mapped output type arguments follow a generic input", () => {
			type X<T> = { [key in keyof T]: T[key] & { _out: never } };

			const inferred = <T>(encoders: {
				[key in keyof T]: Encoder<T[key], X<T[key]>>;
			}) => object<T, X<T>>(encoders as never);

			expectTypeOf<
				ReturnType<typeof inferred<{ foo: string }>>
			>().toEqualTypeOf<
				Encoder<{ foo: string }, { foo: string & { _out: never } }>
			>();
		});

		test("nested literal key follows the declared object", () => {
			const inferred = <In extends object, Out extends object>(
				encoded: Encoder<In, Out>,
				key: keyof Out & string,
			): Encoder<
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
					foo: encoded,
					key: literal(key),
				});

			expectTypeOf<
				ReturnType<typeof inferred<{ a: string }, { b: number }>>
			>().toEqualTypeOf<
				Encoder<
					{ bar: { key: "b" }; foo: { a: string }; key: "b" },
					{ bar: { key: "b" }; foo: { b: number }; key: "b" }
				>
			>();
		});

		test("array field keeps separate input and output", () => {
			const inferred = <In, Out>(
				encoded: Encoder<In, Out>,
			): Encoder<{ foo: In[] }, { foo: Out[] }> =>
				object({ foo: array(encoded) });

			expectTypeOf<ReturnType<typeof inferred<string, number>>>().toEqualTypeOf<
				Encoder<{ foo: string[] }, { foo: number[] }>
			>();
		});

		test("tuple field keeps separate input and output", () => {
			const inferred = <In, Out>(
				encoded: Encoder<In, Out>,
			): Encoder<{ foo: [In] }, { foo: [Out] }> =>
				object({ foo: tuple(encoded) });

			expectTypeOf<ReturnType<typeof inferred<string, number>>>().toEqualTypeOf<
				Encoder<{ foo: [string] }, { foo: [number] }>
			>();
		});

		test("tuple", () => {
			const fixed = <T>(encoded: Encoder<T>) =>
				tuple<[T, "foo"]>(encoded, literal("foo"));
			const inferred = <T>(encoded: Encoder<T>): Encoder<[T, "foo"]> =>
				tuple(encoded, literal("foo"));

			expectTypeOf<ReturnType<typeof fixed<number>>>().toEqualTypeOf<
				Encoder<[number, "foo"]>
			>();
			expectTypeOf<ReturnType<typeof inferred<number>>>().toEqualTypeOf<
				Encoder<[number, "foo"]>
			>();
		});

		test("tuple input and output differ", () => {
			const inferred = <In, Out>(
				encoded: Encoder<In, Out>,
			): Encoder<[In], [Out]> => tuple(encoded);

			expectTypeOf<ReturnType<typeof inferred<string, number>>>().toEqualTypeOf<
				Encoder<[string], [number]>
			>();
		});

		test("union", () => {
			const fixed = <T>(encoded: Encoder<T>) =>
				union<"foo" | T>(literal("foo"), encoded);
			const inferred = <T>(encoded: Encoder<T>): Encoder<"foo" | T> =>
				union(encoded, literal("foo"));

			expectTypeOf<ReturnType<typeof fixed<number>>>().toEqualTypeOf<
				Encoder<"foo" | number>
			>();
			expectTypeOf<ReturnType<typeof inferred<number>>>().toEqualTypeOf<
				Encoder<"foo" | number>
			>();
		});

		test("union input and output differ", () => {
			const inferred = <In, Out>(
				encoded: Encoder<In, Out>,
			): Encoder<"foo" | In, "foo" | Out> => union(literal("foo"), encoded);

			expectTypeOf<
				ReturnType<typeof inferred<string & {}, number>>
			>().toEqualTypeOf<Encoder<"foo" | (string & {}), "foo" | number>>();
		});

		test("split encoder comes first", () => {
			const inferred = <In, Out>(
				encoded: Encoder<In, Out>,
			): Encoder<"foo" | In, "foo" | Out> => union(encoded, literal("foo"));

			expectTypeOf<
				ReturnType<typeof inferred<string & {}, number>>
			>().toEqualTypeOf<Encoder<"foo" | (string & {}), "foo" | number>>();
		});

		test("identity keeps separate input and output", () => {
			const inferred = <In, Out>(encoded: Encoder<In, Out>): Encoder<In, Out> =>
				map((value) => value, encoded);

			expectTypeOf<ReturnType<typeof inferred<string, number>>>().toEqualTypeOf<
				Encoder<string, number>
			>();
		});

		test("oneOrMore input and output differ", () => {
			const inferred = <In, Out>(
				encoded: Encoder<In, Out>,
			): Encoder<[In, ...In[]], [Out, ...Out[]]> => oneOrMore(encoded);

			expectTypeOf<ReturnType<typeof inferred<string, number>>>().toEqualTypeOf<
				Encoder<[string, ...string[]], [number, ...number[]]>
			>();
		});

		test("optional input and output differ", () => {
			const inferred = <In, Out>(
				encoded: Encoder<In, Out>,
			): Encoder<In | null | undefined, Out | undefined> => optional(encoded);

			expectTypeOf<ReturnType<typeof inferred<string, number>>>().toEqualTypeOf<
				Encoder<null | string | undefined, number | undefined>
			>();
		});

		test("nullable input and output differ", () => {
			const inferred = <In, Out>(
				encoded: Encoder<In, Out>,
			): Encoder<In | null, null | Out> => nullable(encoded);

			expectTypeOf<ReturnType<typeof inferred<string, number>>>().toEqualTypeOf<
				Encoder<null | string, null | number>
			>();
		});

		test("tuple second element keeps separate input and output", () => {
			const inferred = <In, Out>(
				encoded: Encoder<In, Out>,
			): Encoder<[In, "foo"], [Out, "foo"]> => tuple(encoded, literal("foo"));

			expectTypeOf<ReturnType<typeof inferred<string, number>>>().toEqualTypeOf<
				Encoder<[string, "foo"], [number, "foo"]>
			>();
		});

		test("tuple elements keep separate input and output", () => {
			const inferred = <A, B, C, D>(
				left: Encoder<A, B>,
				right: Encoder<C, D>,
			): Encoder<[A, C], [B, D]> => tuple(left, right);

			expectTypeOf<
				ReturnType<typeof inferred<string, boolean, number, bigint>>
			>().toEqualTypeOf<Encoder<[string, number], [boolean, bigint]>>();
		});

		test("oneOrMore field keeps separate input and output", () => {
			const inferred = <In, Out>(
				encoded: Encoder<In, Out>,
			): Encoder<{ foo: [In, ...In[]] }, { foo: [Out, ...Out[]] }> =>
				object({ foo: oneOrMore(encoded) });

			expectTypeOf<ReturnType<typeof inferred<string, number>>>().toEqualTypeOf<
				Encoder<{ foo: [string, ...string[]] }, { foo: [number, ...number[]] }>
			>();
		});

		test("optional field keeps separate input and output", () => {
			const inferred = <In, Out>(
				encoded: Encoder<In, Out>,
			): Encoder<{ foo: In | null | undefined }, { foo: Out | undefined }> =>
				object({ foo: optional(encoded) });

			expectTypeOf<ReturnType<typeof inferred<string, number>>>().toEqualTypeOf<
				Encoder<{ foo: null | string | undefined }, { foo: number | undefined }>
			>();
		});

		test("optional partial value is an optional property", () => {
			const inferred = <In, Out>(
				encoded: Encoder<Partial<In>, Partial<Out>>,
			): Encoder<{ foo?: Partial<In> }, { foo?: Partial<Out> }> =>
				object({ foo: optional(encoded) });

			expectTypeOf<
				ReturnType<typeof inferred<{ a: string }, { b: number }>>
			>().toEqualTypeOf<
				Encoder<
					{ foo?: Partial<{ a: string }> },
					{ foo?: Partial<{ b: number }> }
				>
			>();
		});

		test("optional required object stays a required field", () => {
			const inferred = <In extends { a: string }, Out extends { b: number }>(
				encoded: Encoder<In, Out>,
			): Encoder<{ foo: In | null | undefined }, { foo: Out | undefined }> =>
				object({ foo: optional(encoded) });

			expectTypeOf<
				ReturnType<typeof inferred<{ a: string }, { b: number }>>
			>().toEqualTypeOf<
				Encoder<
					{ foo: { a: string } | null | undefined },
					{ foo: { b: number } | undefined }
				>
			>();
		});

		test("optional array stays a required field", () => {
			const inferred = <In, Out>(
				encoded: Encoder<In[], Out[]>,
			): Encoder<
				{ foo: In[] | null | undefined },
				{ foo: Out[] | undefined }
			> => object({ foo: optional(encoded) });

			expectTypeOf<ReturnType<typeof inferred<string, number>>>().toEqualTypeOf<
				Encoder<
					{ foo: Array<string> | null | undefined },
					{ foo: Array<number> | undefined }
				>
			>();
		});

		test("optional oneOrMore stays a required field", () => {
			const inferred = <In, Out>(
				encoded: Encoder<In, Out>,
			): Encoder<
				{ foo: [In, ...In[]] | null | undefined },
				{ foo: [Out, ...Out[]] | undefined }
			> => object({ foo: optional(oneOrMore(encoded)) });

			expectTypeOf<ReturnType<typeof inferred<string, number>>>().toEqualTypeOf<
				Encoder<
					{ foo: [string, ...string[]] | null | undefined },
					{ foo: [number, ...number[]] | undefined }
				>
			>();
		});

		test("nullable field keeps separate input and output", () => {
			const inferred = <In, Out>(
				encoded: Encoder<In, Out>,
			): Encoder<{ foo: In | null }, { foo: null | Out }> =>
				object({ foo: nullable(encoded) });

			expectTypeOf<ReturnType<typeof inferred<string, number>>>().toEqualTypeOf<
				Encoder<{ foo: null | string }, { foo: null | number }>
			>();
		});

		test("literal element follows the declared array", () => {
			const inferred = <T extends Primitive>(key: T): Encoder<{ foo: T[] }> =>
				object<{ foo: T[] }>({ foo: array(literal(key)) });

			expectTypeOf<ReturnType<typeof inferred<string>>>().toEqualTypeOf<
				Encoder<{ foo: Array<string> }>
			>();
		});

		test("explicit literal element follows the declared array", () => {
			const inferred = <T extends Primitive>(key: T): Encoder<{ foo: T[] }> =>
				object<{ foo: T[] }>({ foo: array<T>(literal(key)) });

			expectTypeOf<ReturnType<typeof inferred<string>>>().toEqualTypeOf<
				Encoder<{ foo: Array<string> }>
			>();
		});

		test("promise element stays a promise of the array", () => {
			const inferred = <T extends Primitive>(
				encoded: Encoder<Promise<T>>,
			): Encoder<{ foo: Promise<T[]> }> =>
				object<{ foo: Promise<T[]> }>({ foo: array(encoded) });

			expectTypeOf<ReturnType<typeof inferred<string>>>().toEqualTypeOf<
				Encoder<{ foo: Promise<Array<string>> }>
			>();
		});

		test("literal element follows the declared non-empty array", () => {
			const inferred = <T extends Primitive>(
				key: T,
			): Encoder<{ foo: [T, ...T[]] }> =>
				object<{ foo: [T, ...T[]] }>({ foo: oneOrMore(literal(key)) });

			expectTypeOf<ReturnType<typeof inferred<string>>>().toEqualTypeOf<
				Encoder<{ foo: [string, ...string[]] }>
			>();
		});

		test("explicit literal element follows the declared non-empty array", () => {
			const inferred = <T extends Primitive>(
				key: T,
			): Encoder<{ foo: [T, ...T[]] }> =>
				object<{ foo: [T, ...T[]] }>({ foo: oneOrMore<T>(literal(key)) });

			expectTypeOf<ReturnType<typeof inferred<string>>>().toEqualTypeOf<
				Encoder<{ foo: [string, ...string[]] }>
			>();
		});

		test("promise element stays a promise of the non-empty array", () => {
			const inferred = <T extends Primitive>(
				encoded: Encoder<Promise<T>>,
			): Encoder<{ foo: Promise<[T, ...T[]]> }> =>
				object<{ foo: Promise<[T, ...T[]]> }>({ foo: oneOrMore(encoded) });

			expectTypeOf<ReturnType<typeof inferred<string>>>().toEqualTypeOf<
				Encoder<{ foo: Promise<[string, ...string[]]> }>
			>();
		});

		test("literal element follows the declared tuple", () => {
			const inferred = <T extends Primitive>(key: T): Encoder<{ foo: [T] }> =>
				object<{ foo: [T] }>({ foo: tuple(literal(key)) });

			expectTypeOf<ReturnType<typeof inferred<string>>>().toEqualTypeOf<
				Encoder<{ foo: [string] }>
			>();
		});

		test("literal pair follows the declared tuple", () => {
			const inferred = <T extends Primitive>(
				key: T,
			): Encoder<{ foo: [T, T] }> =>
				object<{ foo: [T, T] }>({
					foo: tuple(literal(key), literal(key)),
				});

			expectTypeOf<ReturnType<typeof inferred<string>>>().toEqualTypeOf<
				Encoder<{ foo: [string, string] }>
			>();
		});

		test("literal member follows the declared union", () => {
			const inferred = <T extends Primitive>(
				key: T,
			): Encoder<{ foo: "x" | T }> =>
				object<{ foo: "x" | T }>({
					foo: union(literal(key), literal("x")),
				});

			expectTypeOf<ReturnType<typeof inferred<string>>>().toEqualTypeOf<
				Encoder<{ foo: string }>
			>();
		});

		test("literal value follows the declared record", () => {
			const inferred = <T extends Primitive>(
				key: T,
			): Encoder<{ foo: Record<string, T> }> =>
				object<{ foo: Record<string, T> }>({
					foo: record(string(), literal(key)),
				});

			expectTypeOf<ReturnType<typeof inferred<string>>>().toEqualTypeOf<
				Encoder<{ foo: Record<string, string> }>
			>();
		});

		test("literal key follows the declared record", () => {
			const inferred = <T extends string>(
				key: T,
			): Encoder<{ foo: Record<T, number> }> =>
				object<{ foo: Record<T, number> }>({
					foo: record(literal(key), number()),
				});

			expectTypeOf<ReturnType<typeof inferred<"a">>>().toEqualTypeOf<
				Encoder<{ foo: Record<"a", number> }>
			>();
		});

		test("literal value follows the declared optional output", () => {
			const inferred = <T extends Primitive>(
				key: T,
			): Encoder<{ foo: T | undefined }> =>
				object<{ foo: T | undefined }>({ foo: optional(literal(key)) });

			expectTypeOf<ReturnType<typeof inferred<string>>>().toEqualTypeOf<
				Encoder<{ foo: string | undefined }>
			>();
		});

		test("literal value follows the declared nullable output", () => {
			const inferred = <T extends Primitive>(
				key: T,
			): Encoder<{ foo: null | T }> =>
				object<{ foo: null | T }>({ foo: nullable(literal(key)) });

			expectTypeOf<ReturnType<typeof inferred<string>>>().toEqualTypeOf<
				Encoder<{ foo: null | string }>
			>();
		});

		test("literal identity follows the declared output", () => {
			const inferred = <T extends Primitive>(key: T): Encoder<{ foo: T }> =>
				object<{ foo: T }>({ foo: map((value) => value, literal(key)) });

			expectTypeOf<ReturnType<typeof inferred<string>>>().toEqualTypeOf<
				Encoder<{ foo: string }>
			>();
		});

		test("tuple pair field keeps separate input and output", () => {
			const inferred = <In, Out>(
				encoded: Encoder<In, Out>,
			): Encoder<{ foo: [In, "foo"] }, { foo: [Out, "foo"] }> =>
				object({ foo: tuple(encoded, literal("foo")) });

			expectTypeOf<ReturnType<typeof inferred<string, number>>>().toEqualTypeOf<
				Encoder<{ foo: [string, "foo"] }, { foo: [number, "foo"] }>
			>();
		});
	});
});
