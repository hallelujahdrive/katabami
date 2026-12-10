import { describe, expect, test } from "vitest";
import { createIssues, getIssueMessage } from "../src";

describe("createIssues", () => {
	test("reuses issues when the arguments match", () => {
		const first = createIssues("custom", "Custom issue");
		const second = createIssues("custom", "Custom issue");

		expect(second).toBe(first);
		expect(getIssueMessage(second)).toBe(getIssueMessage(first));
		expect(getIssueMessage(second)?.format()).toBe("Custom issue");
	});

	test("reuses issues when primitive vars match in any key order", () => {
		const reordered: Record<string, string> = {};
		reordered.received = "number";
		reordered.expected = "string";

		const first = createIssues("string", "Expected {{expected}}", {
			expected: "string",
			received: "number",
		});
		const second = createIssues("string", "Expected {{expected}}", reordered);

		expect(second).toBe(first);
		expect(getIssueMessage(second)?.format()).toBe("Expected string");
	});

	test("keeps a copy of vars", () => {
		const vars: { received: string } = { received: "before" };
		const issues = createIssues("custom", "Custom issue", vars);
		vars.received = "after";

		const again = createIssues("custom", "Custom issue", {
			received: "before",
		});

		expect(again).toBe(issues);
		expect(getIssueMessage(issues)?.vars).toEqual({ received: "before" });
	});

	test("distinguishes primitive var values", () => {
		const values = [null, 0, false, "", "0", "false", "null"] as const;
		const issues = values.map((received) =>
			createIssues("custom", "Custom issue", { received }),
		);

		expect(new Set(issues).size).toBe(values.length);
	});

	test("creates issues when the type or message differs", () => {
		expect(createIssues("custom", "One")).not.toBe(
			createIssues("custom", "Two"),
		);
		expect(createIssues("one", "Custom issue")).not.toBe(
			createIssues("two", "Custom issue"),
		);
		expect(createIssues("a:b", "c")).not.toBe(createIssues("a", "b:c"));
	});

	test("accepts arbitrary message strings", () => {
		const issues = createIssues("field", "not.a.catalog.key", {
			expected: "whatever",
			received: 1,
		});

		expect(getIssueMessage(issues)?.message).toBe("not.a.catalog.key");
		expect(getIssueMessage(issues)?.format()).toBe("not.a.catalog.key");
	});

	test("interpolates placeholders", () => {
		const issues = createIssues(
			"custom",
			"Expected {{expected, quoteString}}, got {{received}}",
			{ expected: "a", received: 1 },
		);

		expect(getIssueMessage(issues)?.format()).toBe('Expected "a", got 1');
	});

	test("reuses nested issues when the children match", () => {
		const child = () => createIssues("string", "Child");
		const first = createIssues("object", "Parent", undefined, {
			name: child(),
		});
		const second = createIssues("object", "Parent", undefined, {
			name: child(),
		});
		const otherKey = createIssues("object", "Parent", undefined, {
			title: child(),
		});

		expect(second).toBe(first);
		expect(otherKey).not.toBe(first);
		expect(getIssueMessage(second.name)?.message).toBe("Child");
	});

	test("reuses union issues only in the same member order", () => {
		const stringIssue = createIssues("string", "One");
		const numberIssue = createIssues("number", "Two");
		const forward = createIssues("union", "Neither", undefined, [
			stringIssue,
			numberIssue,
		]);
		const again = createIssues("union", "Neither", undefined, [
			stringIssue,
			numberIssue,
		]);
		const backward = createIssues("union", "Neither", undefined, [
			numberIssue,
			stringIssue,
		]);

		expect(again).toBe(forward);
		expect(backward).not.toBe(forward);
		expect(Array.isArray(forward)).toBe(true);
	});
});
