import { describe, expectTypeOf, test } from "vitest";
import { type Infer, decoder, encoder } from "../src";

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

	test("map keeps the input and changes the output", () => {
		const length = encoder.string().map((value) => value.length);

		expectTypeOf<Infer<typeof length>>().toEqualTypeOf<number>();
		expectTypeOf<
			Parameters<typeof length.encodeValue>[0]
		>().toEqualTypeOf<string>();
	});

	test("from accepts unknown and returns the decoder output", () => {
		const decoded = decoder.string();
		const encoded = encoder.from(decoded);
		const lazyDecoded = decoder.lazy(async () => decoder.string());
		const lazyEncoded = encoder.from(lazyDecoded);

		expectTypeOf<Infer<typeof encoded>>().toEqualTypeOf<
			Infer<typeof decoded>
		>();
		expectTypeOf<
			Parameters<typeof encoded.encodeValue>[0]
		>().toEqualTypeOf<unknown>();
		expectTypeOf(encoded.getInputSchema()).toEqualTypeOf(
			decoded.getInputSchema(),
		);
		expectTypeOf<Infer<typeof lazyEncoded>>().toEqualTypeOf<
			Infer<typeof lazyDecoded>
		>();
		expectTypeOf(lazyEncoded.getInputSchema()).toEqualTypeOf(
			lazyDecoded.getInputSchema(),
		);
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
});
