import { describe, expectTypeOf, test } from "vitest";
import { type Infer, encoder } from "../src";

describe("Encoder", () => {
	test("string input and output are string", () => {
		const encoded = encoder.string();

		expectTypeOf<Infer<typeof encoded>>().toEqualTypeOf<string>();
		expectTypeOf<
			Parameters<typeof encoded.encodeValue>[0]
		>().toEqualTypeOf<string>();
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
});
