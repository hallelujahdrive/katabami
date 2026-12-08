import { describe, expectTypeOf, test } from "vitest";
import { type Encoder, type Infer, decoder, encoder } from "../src";

describe("Encoder", () => {
	test("string input and output are string", () => {
		const encoded = encoder.string();

		expectTypeOf<Infer<typeof encoded>>().toEqualTypeOf<string>();
		expectTypeOf<
			Parameters<typeof encoded.encodeValue>[0]
		>().toEqualTypeOf<string>();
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
		encoder.object<
			string,
			// @ts-expect-error string is not an object input
			{ name: string }
		>({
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
});
