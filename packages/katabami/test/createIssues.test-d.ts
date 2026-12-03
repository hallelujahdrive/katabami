import { describe, expectTypeOf, test } from "vitest";
import { createIssues, getIssueMessage, type IssueMessageKeys } from "../src";

describe("createIssues", () => {
	test("infers built-in issue message keys", () => {
		const issues = createIssues("custom", "issue.unexpectedType");

		expectTypeOf(getIssueMessage(issues)?.message).toEqualTypeOf<
			"issue.unexpectedType" | undefined
		>();
	});

	test("accepts custom message strings", () => {
		const issues = createIssues("custom", "Custom issue");

		expectTypeOf(getIssueMessage(issues)?.message).toEqualTypeOf<
			"Custom issue" | undefined
		>();
	});

	test("keeps nested issue labels", () => {
		const issues = createIssues("object", "issue.invalidObject", undefined, {
			name: createIssues("string", "issue.unexpectedType", {
				expected: "type.string",
				received: "type.number",
			}),
		});

		expectTypeOf(getIssueMessage(issues)?.message).toEqualTypeOf<
			"issue.invalidObject" | undefined
		>();
		expectTypeOf(getIssueMessage(issues.name)?.type).toEqualTypeOf<
			"string" | undefined
		>();
		expectTypeOf(getIssueMessage(issues.name)?.vars).toEqualTypeOf<
			| {
					expected: "type.string";
					received: "type.number";
			  }
			| undefined
		>();
	});

	test("nests issues for a leaf issue type", () => {
		const issues = createIssues("custom", "Parent", undefined, {
			name: createIssues("custom", "Child"),
		});

		expectTypeOf(getIssueMessage(issues)?.message).toEqualTypeOf<
			"Parent" | undefined
		>();
		expectTypeOf(getIssueMessage(issues.name)?.message).toEqualTypeOf<
			"Child" | undefined
		>();
	});

	test("keeps union member labels", () => {
		const issues = createIssues("union", "issue.invalidUnion", undefined, [
			createIssues("string", "One"),
			createIssues("number", "Two"),
		]);

		expectTypeOf(getIssueMessage(issues)?.type).toEqualTypeOf<
			"union" | undefined
		>();
		expectTypeOf(getIssueMessage(issues[0])?.message).toEqualTypeOf<
			"One" | undefined
		>();
		expectTypeOf(getIssueMessage(issues[1])?.message).toEqualTypeOf<
			"Two" | undefined
		>();
	});

	test("IssueMessageKeys is the built-in issue.* union", () => {
		expectTypeOf<"issue.failedToDecode">().toExtend<IssueMessageKeys>();
		expectTypeOf<"issue.failedToEncode">().toExtend<IssueMessageKeys>();
		expectTypeOf<"issue.unexpectedType">().toExtend<IssueMessageKeys>();
		expectTypeOf<"type.string">().not.toExtend<IssueMessageKeys>();
	});
});
