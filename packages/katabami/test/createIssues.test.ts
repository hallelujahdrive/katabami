import { describe, expect, test } from "vitest";
import {
	createIssues,
	getIssueMessage,
	decoder as katabamiDecoder,
} from "../src";

const { array, object, string, union } = katabamiDecoder;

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
		reordered.received = "type.number";
		reordered.expected = "type.string";

		const first = createIssues("string", "issue.unexpectedType", {
			expected: "type.string",
			received: "type.number",
		});
		const second = createIssues("string", "issue.unexpectedType", reordered);

		expect(second).toBe(first);
		expect(getIssueMessage(second)?.format()).toBe(
			"Expected string, but received number.",
		);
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

	test("reuses nested issues when the children match", () => {
		const child = () =>
			createIssues("string", "issue.unexpectedType", {
				expected: "type.string",
				received: "type.number",
			});
		const first = createIssues("object", "issue.invalidObject", undefined, {
			name: child(),
		});
		const second = createIssues("object", "issue.invalidObject", undefined, {
			name: child(),
		});
		const otherKey = createIssues("object", "issue.invalidObject", undefined, {
			title: child(),
		});

		expect(second).toBe(first);
		expect(otherKey).not.toBe(first);
		expect(getIssueMessage(second)?.format()).toBe(
			"One or more object properties failed validation.",
		);
		expect(getIssueMessage(second.name)?.format()).toBe(
			"Expected string, but received number.",
		);
	});

	test("reuses union issues only in the same member order", () => {
		const stringIssue = createIssues("string", "issue.unexpectedType", {
			expected: "type.string",
			received: "type.boolean",
		});
		const numberIssue = createIssues("number", "issue.unexpectedType", {
			expected: "type.number",
			received: "type.boolean",
		});
		const forward = createIssues("union", "issue.invalidUnion", undefined, [
			stringIssue,
			numberIssue,
		]);
		const again = createIssues("union", "issue.invalidUnion", undefined, [
			stringIssue,
			numberIssue,
		]);
		const backward = createIssues("union", "issue.invalidUnion", undefined, [
			numberIssue,
			stringIssue,
		]);

		expect(again).toBe(forward);
		expect(backward).not.toBe(forward);
		expect(Array.isArray(forward)).toBe(true);
	});

	test("reuses issues created in catch", () => {
		const decoder = string().catch(() => ({
			issues: createIssues("custom", "Custom issue", { received: "nope" }),
			ok: false,
		}));
		const first = decoder.decodeValue(1);
		const second = decoder.decodeValue(true);

		expect(first.ok).toBe(false);
		expect(second.ok).toBe(false);
		if (first.ok || second.ok) return;

		expect(second.issues).toBe(first.issues);
		expect(getIssueMessage(second.issues)?.format()).toBe("Custom issue");
	});

	test("reuses the same decoder failure", () => {
		const decoder = object({
			name: string(),
		});
		const first = decoder.decodeValue({ name: 1 });
		const second = decoder.decodeValue({ name: 1 });
		const different = decoder.decodeValue({ name: true });

		expect(first.ok).toBe(false);
		expect(second.ok).toBe(false);
		expect(different.ok).toBe(false);
		if (first.ok || second.ok || different.ok) return;

		expect(second.issues).toBe(first.issues);
		expect(different.issues).not.toBe(first.issues);
		expect(getIssueMessage(second.issues.name)?.format()).toBe(
			"Expected string, but received number.",
		);
	});

	test("reuses array and union failures", () => {
		const items = array(string());
		const firstItems = items.decodeValue([1, true]);
		const secondItems = items.decodeValue([1, true]);
		const shorterItems = items.decodeValue([1]);

		expect(firstItems.ok).toBe(false);
		expect(secondItems.ok).toBe(false);
		expect(shorterItems.ok).toBe(false);
		if (firstItems.ok || secondItems.ok || shorterItems.ok) return;

		expect(secondItems.issues).toBe(firstItems.issues);
		expect(shorterItems.issues).not.toBe(firstItems.issues);

		const choice = union(string(), object({ name: string() }));
		const firstChoice = choice.decodeValue(1);
		const secondChoice = choice.decodeValue(1);
		const otherChoice = choice.decodeValue(true);

		expect(firstChoice.ok).toBe(false);
		expect(secondChoice.ok).toBe(false);
		expect(otherChoice.ok).toBe(false);
		if (firstChoice.ok || secondChoice.ok || otherChoice.ok) return;

		expect(secondChoice.issues).toBe(firstChoice.issues);
		expect(otherChoice.issues).not.toBe(firstChoice.issues);
	});
});
