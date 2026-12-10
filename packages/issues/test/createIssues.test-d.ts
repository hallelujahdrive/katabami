import { describe, expectTypeOf, test } from "vitest";
import { createIssues, getIssueMessage } from "../src";

describe("createIssues", () => {
	test("infers arbitrary message strings", () => {
		const issues = createIssues("custom", "not.a.catalog.key");

		expectTypeOf(getIssueMessage(issues)?.message).toEqualTypeOf<
			"not.a.catalog.key" | undefined
		>();
	});

	test("infers arbitrary var values", () => {
		const issues = createIssues("field", "Expected {{expected}}", {
			expected: "whatever",
			received: 1,
		});

		expectTypeOf(getIssueMessage(issues)?.type).toEqualTypeOf<
			"field" | undefined
		>();
		expectTypeOf(getIssueMessage(issues)?.vars).toEqualTypeOf<
			| {
					readonly expected: "whatever";
					readonly received: 1;
			  }
			| undefined
		>();
	});

	test("keeps nested issue labels", () => {
		const issues = createIssues("object", "Parent", undefined, {
			name: createIssues("string", "Child"),
		});

		expectTypeOf(getIssueMessage(issues)?.message).toEqualTypeOf<
			"Parent" | undefined
		>();
		expectTypeOf(getIssueMessage(issues.name)?.message).toEqualTypeOf<
			"Child" | undefined
		>();
	});
});
