import * as d from "katabami/decoder";
import * as e from "katabami/encoder";
import { describe, expectTypeOf, test } from "vitest";

describe("subpath exports", () => {
	test("decoder types come from katabami/decoder", () => {
		const name = d.string();

		expectTypeOf(name).toExtend<d.Decoder<string>>();
		expectTypeOf<d.Infer<typeof name>>().toEqualTypeOf<string>();
		expectTypeOf<d.Issues>().toEqualTypeOf<d.Issues>();
	});

	test("encoder types come from katabami/encoder", () => {
		const name = e.string();

		expectTypeOf(name).toExtend<e.Encoder<string>>();
		expectTypeOf<e.Infer<typeof name>>().toEqualTypeOf<string>();
		expectTypeOf<e.EncoderInput<typeof name>>().toEqualTypeOf<string>();
	});
});
