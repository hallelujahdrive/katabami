import { describe, expect, test } from "vitest";
import {
	createIssues,
	flattenIssues,
	getIssueMessage,
	unflattenIssues,
} from "../src";

describe("unflattenIssues", () => {
	test("restores a tree built with createIssues", () => {
		const issues = createIssues("object", "root failed", undefined, {
			foo: createIssues("object", "foo failed", undefined, {
				bar: createIssues("string", "bar failed"),
			}),
		});

		const restored = unflattenIssues(flattenIssues(issues));

		expect(getIssueMessage(restored)?.format()).toBe("root failed");
		expect(getIssueMessage(restored.foo)?.format()).toBe("foo failed");
		expect(getIssueMessage(restored.foo?.bar)?.format()).toBe("bar failed");
	});

	test("restores union members", () => {
		const issues = createIssues("union", "neither", undefined, [
			createIssues("string", "one"),
			createIssues("number", "two"),
		]);

		const restored = unflattenIssues(flattenIssues(issues));

		expect(getIssueMessage(restored)?.format()).toBe("neither");
		expect(getIssueMessage(restored[0])?.format()).toBe("one");
		expect(getIssueMessage(restored[1])?.format()).toBe("two");
	});

	test("accepts Standard Schema path segments", () => {
		const restored = unflattenIssues([
			{ message: "root failed", path: undefined },
			{ message: "nested failed", path: [{ key: "foo" }] },
		]);

		expect(getIssueMessage(restored)?.format()).toBe("root failed");
		expect(getIssueMessage(restored.foo)?.format()).toBe("nested failed");
	});

	test("reuses an identical unflattened tree", () => {
		const flattened = [
			{ message: "root failed", path: undefined },
			{ message: "nested failed", path: ["foo"] },
		];

		expect(unflattenIssues(flattened)).toBe(unflattenIssues(flattened));
	});
});
