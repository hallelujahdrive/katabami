import { describe, expectTypeOf, test } from "vitest";
import {
	type Decoder,
	type FlattenedIssues,
	type FormattedIssue,
	type Issues,
	flattenIssues,
	getIssueMessage,
	type IssuesFromDecoder,
	type UnflattenedIssues,
	type UnflattenedIssuesFromCodec,
	unflattenIssues,
	decoder as katabamiDecoder,
} from "../src";

const { array, int, object, record, string, tuple, union, value } =
	katabamiDecoder;

describe("unflattenIssues", () => {
	test("restores nested object paths from flattened issues without a generic", () => {
		const decoder = object({
			foo: object({
				bar: string(),
			}),
		});

		const result = decoder.decodeValue({ foo: { bar: 1 } });

		if (result.ok) return;

		const flattened = flattenIssues(result.issues);
		expectTypeOf(flattened).toEqualTypeOf<
			FlattenedIssues<typeof result.issues>
		>();

		const restored = unflattenIssues(flattened);

		expectTypeOf(restored).toExtend<{
			readonly foo?: {
				readonly bar?: unknown;
			};
		}>();

		expectTypeOf(getIssueMessage(restored)).toEqualTypeOf<
			FormattedIssue | undefined
		>();
		expectTypeOf(getIssueMessage(restored.foo)).toEqualTypeOf<
			FormattedIssue | undefined
		>();
		expectTypeOf(getIssueMessage(restored.foo?.bar)).toEqualTypeOf<
			FormattedIssue | undefined
		>();
		expectTypeOf(getIssueMessage(restored.foo?.bar)?.format()).toEqualTypeOf<
			string | undefined
		>();
	});

	test("preserves nested object paths from decoder type", () => {
		const decoder = object({
			foo: object({
				bar: string(),
			}),
		});

		const result = decoder.decodeValue({ foo: { bar: 1 } });

		if (result.ok) return;

		const restored = unflattenIssues<typeof decoder>(
			flattenIssues(result.issues),
		);

		expectTypeOf(restored).toExtend<{
			readonly foo?: {
				readonly bar?: unknown;
			};
		}>();

		expectTypeOf(getIssueMessage(restored)).toEqualTypeOf<
			FormattedIssue | undefined
		>();
		expectTypeOf(getIssueMessage(restored.foo)).toEqualTypeOf<
			FormattedIssue | undefined
		>();
		expectTypeOf(getIssueMessage(restored.foo?.bar)).toEqualTypeOf<
			FormattedIssue | undefined
		>();
		expectTypeOf(getIssueMessage(restored.foo?.bar)?.format()).toEqualTypeOf<
			string | undefined
		>();

		type Paths = UnflattenedIssuesFromCodec<typeof decoder>;
		expectTypeOf<Paths>().toExtend<{
			readonly foo?: {
				readonly bar?: unknown;
			};
		}>();
	});

	test("original issues type is preserved", () => {
		const decoder = object({
			foo: object({
				bar: string(),
			}),
		});

		const result = decoder.decodeValue({ foo: { bar: 1 } });
		if (result.ok) return;

		const restored = unflattenIssues(flattenIssues(result.issues));

		const issues:
			| IssuesFromDecoder<typeof decoder>
			| UnflattenedIssuesFromCodec<typeof decoder> = restored;

		expectTypeOf(getIssueMessage(issues)?.type).toExtend<
			"formatted" | "object" | undefined
		>();
	});

	test("plain Standard Schema arrays stay open-typed", () => {
		const restored = unflattenIssues([
			{ message: "root failed", path: undefined },
			{ message: "nested failed", path: [{ key: "foo" }] },
		]);

		expectTypeOf(restored).toEqualTypeOf<UnflattenedIssues>();
		expectTypeOf(getIssueMessage(restored.foo)).toEqualTypeOf<
			FormattedIssue | undefined
		>();
	});

	test("restores array element paths without a generic", () => {
		const decoder = array(string());
		const result = decoder.decodeValue([1]);
		if (result.ok) return;

		const restored = unflattenIssues(flattenIssues(result.issues));

		expectTypeOf(getIssueMessage(restored[0])).toEqualTypeOf<
			FormattedIssue | undefined
		>();
	});

	test("restores union members as a tuple", () => {
		const decoder = union(
			object({ city: string(), name: string() }),
			object({ age: int() }),
		);
		const result = decoder.decodeValue({ city: true, name: 1 });
		if (result.ok) return;

		const restored = unflattenIssues(flattenIssues(result.issues));

		expectTypeOf(restored).toExtend<readonly unknown[]>();
		expectTypeOf(restored["length"]).toEqualTypeOf<2>();
		expectTypeOf(getIssueMessage(restored)).toEqualTypeOf<
			FormattedIssue | undefined
		>();
		expectTypeOf(getIssueMessage(restored[0])).toEqualTypeOf<
			FormattedIssue | undefined
		>();
		expectTypeOf(getIssueMessage(restored[0]?.city)).toEqualTypeOf<
			FormattedIssue | undefined
		>();
		expectTypeOf(getIssueMessage(restored[0]?.name)).toEqualTypeOf<
			FormattedIssue | undefined
		>();
		expectTypeOf(getIssueMessage(restored[1]?.age)).toEqualTypeOf<
			FormattedIssue | undefined
		>();

		type FirstHasAge = "age" extends keyof NonNullable<(typeof restored)[0]>
			? true
			: false;
		expectTypeOf<FirstHasAge>().toEqualTypeOf<false>();
	});

	test("restores a union nested in an object", () => {
		const decoder = object({
			union: union(string(), int(), object({ foo: string() })),
		});
		const result = decoder.decodeValue({ union: { foo: 1 } });
		if (result.ok) return;

		const restored = unflattenIssues(flattenIssues(result.issues));
		type Members = NonNullable<(typeof restored)["union"]>;

		expectTypeOf<Members>().toExtend<readonly unknown[]>();
		expectTypeOf<Members["length"]>().toEqualTypeOf<3>();
		expectTypeOf(getIssueMessage(restored.union?.[2])).toEqualTypeOf<
			FormattedIssue | undefined
		>();
		expectTypeOf(getIssueMessage(restored.union?.[2]?.foo)).toEqualTypeOf<
			FormattedIssue | undefined
		>();

		type FirstHasFoo = "foo" extends keyof NonNullable<Members[0]>
			? true
			: false;
		expectTypeOf<FirstHasFoo>().toEqualTypeOf<false>();
	});

	test("keeps tuple indexes and record keys distinct from unions", () => {
		const tuples = tuple(string(), int());
		const tupleResult = tuples.decodeValue([1, "nope"]);
		if (tupleResult.ok) return;

		const restoredTuple = unflattenIssues(flattenIssues(tupleResult.issues));
		type TupleIsArray = typeof restoredTuple extends readonly unknown[]
			? true
			: false;
		expectTypeOf<TupleIsArray>().toEqualTypeOf<false>();
		expectTypeOf(getIssueMessage(restoredTuple[0])).toEqualTypeOf<
			FormattedIssue | undefined
		>();
		expectTypeOf(getIssueMessage(restoredTuple[1])).toEqualTypeOf<
			FormattedIssue | undefined
		>();

		const records = record(string(), object({ name: string() }));
		const recordResult = records.decodeValue({ a: { name: 1 } });
		if (recordResult.ok) return;

		const restoredRecord = unflattenIssues(flattenIssues(recordResult.issues));
		expectTypeOf(getIssueMessage(restoredRecord.a?.name)).toEqualTypeOf<
			FormattedIssue | undefined
		>();
	});

	test("maps an open flattened list from an expression", () => {
		const flattenedIssuesDecoder: Decoder<FlattenedIssues> = value();

		const unflattened: Decoder<
			FlattenedIssues,
			UnflattenedIssues,
			Issues,
			false
		> = flattenedIssuesDecoder.map((issues) => unflattenIssues(issues));

		expectTypeOf(unflattened).toEqualTypeOf<
			Decoder<FlattenedIssues, UnflattenedIssues, Issues, false>
		>();
	});

	test("maps a finite flattened tuple from an expression", () => {
		const decoder = object({
			foo: object({
				bar: string(),
			}),
		});
		const result = decoder.decodeValue({ foo: { bar: 1 } });
		if (result.ok) return;

		const flattened = flattenIssues(result.issues);
		const restored = unflattenIssues(flattened);
		const flattenedDecoder: Decoder<typeof flattened> = value();

		const unflattened: Decoder<
			typeof flattened,
			typeof restored,
			Issues,
			false
		> = flattenedDecoder.map((issues) => unflattenIssues(issues));

		expectTypeOf(unflattened).toEqualTypeOf<
			Decoder<typeof flattened, typeof restored, Issues, false>
		>();
	});
});
