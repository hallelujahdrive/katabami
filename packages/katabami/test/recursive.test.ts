import { describe, expect, test } from "vitest";
import {
	type Decoder,
	type Encoder,
	decoder,
	encoder,
	getIssueMessage,
} from "../src";

// `optional` accepts null, so an `Encoder<Node>` annotation includes it.
type Node = {
	foo: string;
	x?: Node | null;
};

describe("recursive codec annotation", () => {
	test("decoder reports a nested field failure", () => {
		const node: Decoder<Node> = decoder.object({
			foo: decoder.string(),
			x: decoder.optional(decoder.lazy(() => node)),
		});
		const result = node.decodeValue({ foo: "bar", x: { foo: 1 } });

		expect(result.ok).toBe(false);
		if (result.ok) return;

		expect(getIssueMessage(result.issues.x?.foo)?.format()).toBe(
			"Expected string, but received number.",
		);
	});

	test("encoder reports a nested field failure", () => {
		const node: Encoder<Node> = encoder.object({
			foo: encoder.string(),
			x: encoder.optional(encoder.lazy(() => node)),
		});
		const result = node.encodeValue({
			foo: "bar",
			x: { foo: 1 },
		} as unknown as Node);

		expect(result.ok).toBe(false);
		if (result.ok) return;

		expect(getIssueMessage(result.issues.x?.foo)?.format()).toBe(
			"Expected string, but received number.",
		);
	});
});
