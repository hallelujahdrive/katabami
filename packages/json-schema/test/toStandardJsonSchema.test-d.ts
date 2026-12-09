import type { StandardJSONSchemaV1 as SpecStandardJSONSchemaV1 } from "@standard-schema/spec";
import * as k from "katabami";
import { describe, expectTypeOf, test } from "vitest";
import { type StandardJSONSchemaV1, toStandardJsonSchema } from "../src";

describe("toStandardJsonSchema types", () => {
	test("satisfies StandardJSONSchemaV1", () => {
		const schema = toStandardJsonSchema(k.decoder.string());

		expectTypeOf(schema).toExtend<StandardJSONSchemaV1<string>>();
		expectTypeOf(schema).toExtend<SpecStandardJSONSchemaV1<string>>();
		expectTypeOf(
			schema["~standard"].jsonSchema.input({ target: "draft-2020-12" }),
		).toEqualTypeOf<Record<string, unknown>>();
	});

	test("keeps mapped input and replaces output", () => {
		const schema = toStandardJsonSchema(
			k.decoder.string().map((value) => value.length),
		);

		expectTypeOf<
			StandardJSONSchemaV1.InferInput<typeof schema>
		>().toEqualTypeOf<string>();
		expectTypeOf<
			StandardJSONSchemaV1.InferOutput<typeof schema>
		>().toEqualTypeOf<number>();
	});

	test("infers encoder input and resolved output", () => {
		const schema = toStandardJsonSchema(k.encoder.string());
		const mapped = toStandardJsonSchema(
			k.encoder.string().map((value) => value.length),
		);
		const asyncMapped = toStandardJsonSchema(
			k.encoder.string().map(async (value) => value.length),
		);

		expectTypeOf(schema).toExtend<StandardJSONSchemaV1<string>>();
		expectTypeOf(schema).toExtend<SpecStandardJSONSchemaV1<string>>();
		expectTypeOf<
			StandardJSONSchemaV1.InferInput<typeof mapped>
		>().toEqualTypeOf<string>();
		expectTypeOf<
			StandardJSONSchemaV1.InferOutput<typeof mapped>
		>().toEqualTypeOf<number>();
		expectTypeOf<
			StandardJSONSchemaV1.InferOutput<typeof asyncMapped>
		>().toEqualTypeOf<number>();
	});
});
