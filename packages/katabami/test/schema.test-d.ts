import { describe, expectTypeOf, test } from "vitest";
import {
	type CodecSchema,
	type Decoder,
	type Infer,
	type CodecIssue,
	type SchemaAsyncOf,
	type SchemaResult,
	decoder as katabamiDecoder,
} from "../src";

const { array, int, lazy, object, record, string, succeed } = katabamiDecoder;

type GetSchema<T extends Decoder<unknown, unknown, CodecIssue, boolean>> =
	ReturnType<T["getInputSchema"]>;

describe("getInputSchema", () => {
	test("sync decoder", () => {
		const _decoder = string();

		expectTypeOf<SchemaAsyncOf<typeof _decoder>>().toEqualTypeOf<false>();
		expectTypeOf<GetSchema<typeof _decoder>>().toEqualTypeOf<CodecSchema>();
		expectTypeOf(_decoder.getInputSchema()).toEqualTypeOf<CodecSchema>();
		expectTypeOf(_decoder.getOutputSchema()).toEqualTypeOf<CodecSchema>();
	});

	test("async decoder", () => {
		const _decoder = lazy(() => Promise.resolve(object({ name: string() })));

		expectTypeOf<Infer<typeof _decoder>>().toEqualTypeOf<
			Promise<{ name: string }>
		>();
		expectTypeOf<SchemaAsyncOf<typeof _decoder>>().toEqualTypeOf<true>();
		expectTypeOf<GetSchema<typeof _decoder>>().toEqualTypeOf<
			Promise<CodecSchema>
		>();
		expectTypeOf(_decoder.getInputSchema()).toEqualTypeOf<
			Promise<CodecSchema>
		>();
	});

	test("array with async decode preserves sync schema", () => {
		const _decoder = array(
			string().andThen(() => {
				return new Promise<Decoder<string>>((resolve) =>
					resolve(succeed("foo")),
				);
			}),
		);

		expectTypeOf<SchemaAsyncOf<typeof _decoder>>().toEqualTypeOf<false>();
		expectTypeOf<
			SchemaResult<SchemaAsyncOf<typeof _decoder>>
		>().toEqualTypeOf<CodecSchema>();
		expectTypeOf(_decoder.getInputSchema()).toEqualTypeOf<CodecSchema>();
	});

	test("object with async decode preserves sync schema", () => {
		const _decoder = object({
			age: int().andThen((value) => {
				return new Promise<Decoder<typeof value, typeof value, never>>(
					(resolve) => resolve(succeed(value)),
				);
			}),
			name: string(),
		});

		expectTypeOf<SchemaAsyncOf<typeof _decoder>>().toEqualTypeOf<false>();
		expectTypeOf(_decoder.getInputSchema()).toEqualTypeOf<CodecSchema>();
	});

	test("record with async decode preserves sync schema", () => {
		const _decoder = record(
			string(),
			string().andThen(() => {
				return new Promise<Decoder<string>>((resolve) =>
					resolve(succeed("foo")),
				);
			}),
		);

		expectTypeOf<SchemaAsyncOf<typeof _decoder>>().toEqualTypeOf<false>();
		expectTypeOf(_decoder.getInputSchema()).toEqualTypeOf<CodecSchema>();
	});
});
