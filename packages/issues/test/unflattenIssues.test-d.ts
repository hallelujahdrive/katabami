import { describe, expectTypeOf, test } from "vitest";
import {
	type FlattenedIssues,
	type FormattedIssue,
	createIssues,
	flattenIssues,
	getIssueMessage,
	type StandardSchemaIssue,
	type UnflattenedIssues,
	unflattenIssues,
} from "../src";

describe("unflattenIssues", () => {
	test("restores literal paths from a finite tuple", () => {
		const issues = createIssues("object", "root", undefined, {
			foo: createIssues("object", "foo", undefined, {
				bar: createIssues("string", "bar"),
			}),
		});
		const flattened = flattenIssues(issues);
		const restored = unflattenIssues(flattened);

		expectTypeOf(flattened).toEqualTypeOf<FlattenedIssues<typeof issues>>();
		expectTypeOf(restored).toExtend<{
			readonly foo?: {
				readonly bar?: unknown;
			};
		}>();
		expectTypeOf(getIssueMessage(restored.foo?.bar)).toEqualTypeOf<
			FormattedIssue | undefined
		>();
	});

	test("plain Standard Schema arrays stay open-typed", () => {
		const flattened: readonly StandardSchemaIssue[] = [
			{ message: "root failed" },
			{ message: "nested failed", path: [{ key: "foo" }] },
		];
		const restored = unflattenIssues(flattened);

		expectTypeOf(restored).toEqualTypeOf<UnflattenedIssues>();
		expectTypeOf(getIssueMessage(restored.foo)).toEqualTypeOf<
			FormattedIssue | undefined
		>();
	});
});
