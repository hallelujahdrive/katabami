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
	type UnflattenedIssuesFromFlattened,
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

	test("merges fields from every member of a flattened union", () => {
		type X = [
			{ path: ["foo"] },
			{ message: "bar failed"; path: ["foo", "bar"] },
		];
		type Y = [
			{ path: ["hoge"] },
			{ message: "hoge failed"; path: ["hoge", "huga"] },
		];
		type Merged = UnflattenedIssuesFromFlattened<X | Y>;
		type OnlyX = UnflattenedIssuesFromFlattened<X>;

		type HasFoo = "foo" extends keyof Merged ? true : false;
		type HasHoge = "hoge" extends keyof Merged ? true : false;
		type HasHuga = "huga" extends keyof NonNullable<Merged["hoge"]>
			? true
			: false;
		type HasBar = "bar" extends keyof NonNullable<Merged["foo"]> ? true : false;
		type OnlyXHasHoge = "hoge" extends keyof OnlyX ? true : false;

		expectTypeOf<HasFoo>().toEqualTypeOf<true>();
		expectTypeOf<HasHoge>().toEqualTypeOf<true>();
		expectTypeOf<HasHuga>().toEqualTypeOf<true>();
		expectTypeOf<HasBar>().toEqualTypeOf<true>();
		expectTypeOf<OnlyXHasHoge>().toEqualTypeOf<false>();

		type Shared = UnflattenedIssuesFromFlattened<
			[{ path: ["foo", "bar", "a"] }] | [{ path: ["foo", "bar", "b"] }]
		>;
		type Bar = NonNullable<NonNullable<Shared["foo"]>["bar"]>;
		type HasA = "a" extends keyof Bar ? true : false;
		type HasB = "b" extends keyof Bar ? true : false;

		expectTypeOf<HasA>().toEqualTypeOf<true>();
		expectTypeOf<HasB>().toEqualTypeOf<true>();
	});
});
