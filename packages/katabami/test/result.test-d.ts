import { describe, expectTypeOf, test } from "vitest";
import {
	deserializeResult,
	type FlattenedIssues,
	type FormattedIssue,
	type Formatter,
	getIssueMessage,
	serializeResult,
	type UnflattenedIssues,
	type UnflattenedIssuesFromCodec,
	unwrapResult,
	decoder as katabamiDecoder,
	encoder,
} from "../src";

const { object, string } = katabamiDecoder;

describe("serializeResult", () => {
	test("flattens failed issues and restores typed paths without a generic", () => {
		const decoder = object({
			foo: object({
				bar: string(),
			}),
		});

		const result = decoder.decodeValue({ foo: { bar: 1 } });

		if (result.ok) return;

		const serialized = serializeResult(result);

		expectTypeOf(serialized.issues).toEqualTypeOf<
			FlattenedIssues<typeof result.issues>
		>();

		const restored = deserializeResult(serialized);

		expectTypeOf(restored.ok).toEqualTypeOf<false>();
		expectTypeOf(getIssueMessage(restored.issues)).toEqualTypeOf<
			FormattedIssue | undefined
		>();
		expectTypeOf(getIssueMessage(restored.issues.foo?.bar)).toEqualTypeOf<
			FormattedIssue | undefined
		>();
	});

	test("preserves a successful value type", () => {
		const decoder = object({
			foo: string(),
		});
		const result = decoder.decodeValue({ foo: "bar" });
		if (!result.ok) return;

		const serialized = serializeResult(result);
		const restored = deserializeResult(serialized);

		if (!restored.ok) return;

		expectTypeOf(serialized.value).toEqualTypeOf<{ foo: string }>();
		expectTypeOf(restored.value).toEqualTypeOf<{ foo: string }>();
	});

	test("JSON-parsed issues stay open-typed unless a decoder generic is passed", () => {
		const decoder = object({
			foo: object({
				bar: string(),
			}),
		});
		const result = decoder.decodeValue({ foo: { bar: 1 } });

		if (result.ok) return;

		const parsed = JSON.parse(JSON.stringify(serializeResult(result))) as {
			issues: { message: string; path?: ReadonlyArray<string> }[];
			ok: false;
		};

		const restored = deserializeResult(parsed);

		if (restored.ok) return;

		expectTypeOf(restored.issues).toEqualTypeOf<UnflattenedIssues>();

		const typed = deserializeResult<typeof decoder>(parsed);

		if (typed.ok) return;

		expectTypeOf(typed.issues).toEqualTypeOf<
			UnflattenedIssuesFromCodec<typeof decoder>
		>();
		expectTypeOf(getIssueMessage(typed.issues.foo?.bar)).toEqualTypeOf<
			FormattedIssue | undefined
		>();

		const encoded = encoder.object({
			foo: encoder.object({
				bar: encoder.string(),
			}),
		});
		const fromEncoder = deserializeResult<typeof encoded>(parsed);

		if (fromEncoder.ok) return;

		expectTypeOf(fromEncoder.issues).toEqualTypeOf<
			UnflattenedIssuesFromCodec<typeof encoded>
		>();
	});
});

describe("unwrapResult", () => {
	test("returns the decoded value type", () => {
		const decoder = object({
			foo: string(),
		});
		const result = decoder.decodeValue({ foo: "bar" });

		expectTypeOf(unwrapResult(result)).toEqualTypeOf<{ foo: string }>();

		if (!result.ok) return;

		expectTypeOf(unwrapResult(result)).toEqualTypeOf<{ foo: string }>();
		expectTypeOf(unwrapResult(result, "Failed")).toEqualTypeOf<{
			foo: string;
		}>();
		expectTypeOf<Parameters<typeof unwrapResult>[1]>().toEqualTypeOf<
			Formatter | string | undefined
		>();
	});
});
