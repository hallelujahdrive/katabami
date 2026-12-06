import { describe, expectTypeOf, test } from "vitest";
import * as katabami from "../src";
import {
	type CodecSchema,
	type Decoder,
	type Infer,
	type IssuesFromDecoder,
	type SchemaAsyncOf,
	type StandardSchemaV1,
	decoder as katabamiDecoder,
} from "../src";
import { replaceSchema } from "../src/dev";

const { lazy, object, string, succeed } = katabamiDecoder;

describe("replaceSchema", () => {
	test("keeps inferred value and issue types", () => {
		const decoder = replaceSchema(string(), {
			format: "date-time",
			kind: "string",
		});

		expectTypeOf<Infer<typeof decoder>>().toEqualTypeOf<string>();
		expectTypeOf<IssuesFromDecoder<typeof decoder>>().toEqualTypeOf<
			IssuesFromDecoder<ReturnType<typeof string>>
		>();
		expectTypeOf<SchemaAsyncOf<typeof decoder>>().toEqualTypeOf<false>();
		expectTypeOf(decoder.getInputSchema()).toEqualTypeOf<CodecSchema>();
	});

	test("keeps a mapped standard schema input", () => {
		const decoder = replaceSchema(
			string().map((value) => value.length),
			{ kind: "string" },
		);

		expectTypeOf<
			StandardSchemaV1.InferInput<typeof decoder>
		>().toEqualTypeOf<string>();
		expectTypeOf<
			StandardSchemaV1.InferOutput<typeof decoder>
		>().toEqualTypeOf<number>();
	});

	test("keeps async decode and makes schema sync", () => {
		const decoder = replaceSchema(
			string().andThen((value) => {
				return new Promise<Decoder<string, string, never>>((resolve) =>
					resolve(succeed(value)),
				);
			}),
			{ kind: "string", minLength: 1 },
		);

		expectTypeOf<Infer<typeof decoder>>().toEqualTypeOf<Promise<string>>();
		expectTypeOf<SchemaAsyncOf<typeof decoder>>().toEqualTypeOf<false>();
	});

	test("replacing lazy async schema is sync", () => {
		const decoder = replaceSchema(
			lazy(() => Promise.resolve(object({ name: string() }))),
			{ kind: "string" },
		);

		expectTypeOf<SchemaAsyncOf<typeof decoder>>().toEqualTypeOf<false>();
		expectTypeOf(decoder.getInputSchema()).toEqualTypeOf<CodecSchema>();
		expectTypeOf(decoder.getOutputSchema()).toEqualTypeOf<CodecSchema>();
	});

	test("replacing both sides of an async schema is sync", () => {
		const decoder = replaceSchema(
			lazy(() => Promise.resolve(object({ name: string() }))),
			{
				input: { kind: "string" },
				output: { kind: "string" },
			},
		);

		expectTypeOf<SchemaAsyncOf<typeof decoder>>().toEqualTypeOf<false>();
		expectTypeOf(decoder.getOutputSchema()).toEqualTypeOf<CodecSchema>();
	});

	test("replacing one side of an async schema stays async", () => {
		const decoder = replaceSchema(
			lazy(() => Promise.resolve(object({ name: string() }))),
			{ output: { kind: "string" } },
		);

		expectTypeOf<SchemaAsyncOf<typeof decoder>>().toEqualTypeOf<true>();
		expectTypeOf(decoder.getInputSchema()).toEqualTypeOf<
			Promise<CodecSchema>
		>();
		expectTypeOf(decoder.getOutputSchema()).toEqualTypeOf<
			Promise<CodecSchema>
		>();
	});

	test("is not exported from katabami", () => {
		expectTypeOf(katabami).not.toHaveProperty("replaceSchema");
	});
});
