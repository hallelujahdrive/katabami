import { describe, expectTypeOf, test } from "vitest";
import { type Decoder, type Encoder, decoder, encoder } from "../src";

type HasNestedNodePaths<T> = T extends {
	readonly foo?: unknown;
	readonly x?: {
		readonly foo?: unknown;
		readonly x?: unknown;
	};
}
	? true
	: false;

// `optional` accepts null, so an `Encoder<Node>` annotation includes it.
type Node = {
	foo: string;
	x?: Node | null;
};

describe("recursive codec annotation", () => {
	test("decoder keeps issue paths through lazy", () => {
		const node: Decoder<Node> = decoder.object({
			foo: decoder.string(),
			x: decoder.optional(decoder.lazy(() => node)),
		});
		const result = node.decodeValue({});

		if (result.ok) return;

		expectTypeOf<
			HasNestedNodePaths<typeof result.issues>
		>().toEqualTypeOf<true>();
		expectTypeOf<NonNullable<typeof result.issues.x>>().toHaveProperty("foo");
		expectTypeOf<NonNullable<typeof result.issues.x>>().toHaveProperty("x");
		expectTypeOf<
			NonNullable<NonNullable<typeof result.issues.x>["x"]>
		>().toHaveProperty("foo");
	});

	test("encoder keeps issue paths through lazy", () => {
		const node: Encoder<Node> = encoder.object({
			foo: encoder.string(),
			x: encoder.optional(encoder.lazy(() => node)),
		});
		const result = node.encodeValue({ foo: "bar" });

		if (result.ok) return;

		expectTypeOf<
			HasNestedNodePaths<typeof result.issues>
		>().toEqualTypeOf<true>();
		expectTypeOf<NonNullable<typeof result.issues.x>>().toHaveProperty("foo");
		expectTypeOf<NonNullable<typeof result.issues.x>>().toHaveProperty("x");
		expectTypeOf<
			NonNullable<NonNullable<typeof result.issues.x>["x"]>
		>().toHaveProperty("foo");
	});

	test("a primitive annotation stays a leaf", () => {
		const text: Decoder<string> = decoder.string();
		const encoded: Encoder<string> = encoder.string();
		const decoded = text.decodeValue(1);
		const encodedResult = encoded.encodeValue("ok");

		if (!decoded.ok) {
			expectTypeOf<
				HasNestedNodePaths<typeof decoded.issues>
			>().toEqualTypeOf<false>();
		}

		if (!encodedResult.ok) {
			expectTypeOf<
				HasNestedNodePaths<typeof encodedResult.issues>
			>().toEqualTypeOf<false>();
		}
	});
});
