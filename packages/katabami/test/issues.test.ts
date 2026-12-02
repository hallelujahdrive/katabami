import { describe, expect, test } from "vitest";
import {
	createIssues,
	flattenIssues,
	getIssueMessage,
	type UnflattenedIssues,
	unflattenIssues,
	decoder as katabamiDecoder,
} from "../src";

const {
	array,
	at,
	boolean,
	failed,
	field,
	index,
	int,
	literal,
	map,
	nullable,
	number,
	object,
	oneOrMore,
	optional,
	record,
	string,
	tuple,
	union,
} = katabamiDecoder;

describe("issues", () => {
	describe("array decoder", () => {
		const decoder = array(string());

		test("unexpected type", () => {
			const result = decoder.decodeValue(1);

			expect(result).toStrictEqual({
				issues: expect.anything(),
				ok: false,
			});

			expect(getIssueMessage(result.issues)?.format()).toStrictEqual(
				"Expected array, but received number.",
			);
		});

		test("unexpected value", () => {
			const result = decoder.decodeValue([1]);

			expect(result).toStrictEqual({
				issues: expect.anything(),
				ok: false,
			});

			expect(getIssueMessage(result.issues?.[0])?.format()).toStrictEqual(
				"Expected string, but received number.",
			);
		});
	});

	describe("at decoder", () => {
		const decoder = at(["foo", "bar"], string());

		test("unexpected type", () => {
			const result = decoder.decodeValue(1);

			expect(result).toStrictEqual({
				issues: expect.anything(),
				ok: false,
			});

			expect(getIssueMessage(result.issues)?.format()).toStrictEqual(
				"Expected object, but received number.",
			);
		});

		test("missing nested field", () => {
			const result = decoder.decodeValue({ foo: {} });

			expect(result).toStrictEqual({
				issues: expect.anything(),
				ok: false,
			});

			expect(getIssueMessage(result.issues)?.format()).toStrictEqual(
				'Object property "foo" failed validation.',
			);
			expect(getIssueMessage(result.issues?.foo)?.format()).toStrictEqual(
				'Object property "bar" failed validation.',
			);
		});
	});

	describe("at decoder", () => {
		const decoder = at(["foo", "bar"], string());

		test("unexpected type", () => {
			const result = decoder.decodeValue(1);

			expect(result).toStrictEqual({
				issues: expect.anything(),
				ok: false,
			});

			expect(getIssueMessage(result.issues)?.format()).toStrictEqual(
				"Expected object, but received number.",
			);
		});

		test("missing nested field", () => {
			const result = decoder.decodeValue({ foo: {} });

			expect(result).toStrictEqual({
				issues: expect.anything(),
				ok: false,
			});

			expect(getIssueMessage(result.issues)?.format()).toStrictEqual(
				'Object property "foo" failed validation.',
			);
			expect(getIssueMessage(result.issues?.foo)?.format()).toStrictEqual(
				'Object property "bar" failed validation.',
			);
		});
	});

	describe("boolean decoder", () => {
		const decoder = boolean();

		test("unexpected type", () => {
			const result = decoder.decodeValue("foo");

			expect(result).toStrictEqual({
				issues: expect.anything(),
				ok: false,
			});

			expect(getIssueMessage(result.issues)?.format()).toStrictEqual(
				"Expected boolean, but received string.",
			);
		});
	});

	describe("failed decoder", () => {
		test("default message", () => {
			const decoder = failed("issue.failedToDecode");

			const result = decoder.decodeValue("foo");

			expect(result).toStrictEqual({
				issues: expect.anything(),
				ok: false,
			});

			expect(getIssueMessage(result.issues)?.format()).toStrictEqual(
				"Failed to decode.",
			);
		});

		test("custom message", () => {
			const decoder = failed("custom message");

			const result = decoder.decodeValue("foo");

			expect(result).toStrictEqual({
				issues: expect.anything(),
				ok: false,
			});

			expect(getIssueMessage(result.issues)?.format()).toStrictEqual(
				"custom message",
			);
		});
	});

	describe("field decoder", () => {
		const decoder = field("foo", string());

		test("unexpected type", () => {
			const result = decoder.decodeValue(1);

			expect(result).toStrictEqual({
				issues: expect.anything(),
				ok: false,
			});

			expect(getIssueMessage(result.issues)?.format()).toStrictEqual(
				"Expected object, but received number.",
			);
		});

		test("missing field", () => {
			const result = decoder.decodeValue({});

			expect(result).toStrictEqual({
				issues: expect.anything(),
				ok: false,
			});

			expect(getIssueMessage(result.issues)?.format()).toStrictEqual(
				'Object property "foo" failed validation.',
			);
		});

		describe("optional field", () => {
			const decoder = field("foo", optional(string()));

			test("missing field", () => {
				const result = decoder.decodeValue({});

				expect(result).toStrictEqual({
					ok: true,
					value: undefined,
				});
			});
		});

		describe("nullable field", () => {
			const decoder = field("foo", nullable(string()));

			test("null field", () => {
				const result = decoder.decodeValue({ foo: null });

				expect(result).toStrictEqual({
					ok: true,
					value: null,
				});
			});

			test("missing field", () => {
				const result = decoder.decodeValue({});

				expect(result).toStrictEqual({
					issues: expect.anything(),
					ok: false,
				});
			});
		});
	});

	describe("index decoder", () => {
		const decoder = index(0, string());

		test("unexpected type", () => {
			const result = decoder.decodeValue(1);

			expect(result).toStrictEqual({
				issues: expect.anything(),
				ok: false,
			});

			expect(getIssueMessage(result.issues)?.format()).toStrictEqual(
				"Expected array, but received number.",
			);
		});

		test("out of bounds", () => {
			const result = decoder.decodeValue([]);

			expect(result).toStrictEqual({
				issues: expect.anything(),
				ok: false,
			});

			expect(getIssueMessage(result.issues)?.format()).toStrictEqual(
				'Array index "0" failed validation.',
			);

			expect(getIssueMessage(result.issues?.[0])?.format()).toStrictEqual(
				"Expected string, but received undefined.",
			);
		});

		test("unexpected value", () => {
			const result = decoder.decodeValue([1]);

			expect(result).toStrictEqual({
				issues: expect.anything(),
				ok: false,
			});

			expect(getIssueMessage(result.issues)?.format()).toStrictEqual(
				'Array index "0" failed validation.',
			);

			expect(getIssueMessage(result.issues?.[0])?.format()).toStrictEqual(
				"Expected string, but received number.",
			);
		});
	});

	describe("integer decoder", () => {
		const decoder = int();

		test("unexpected type", () => {
			const result = decoder.decodeValue("foo");

			expect(result).toStrictEqual({
				issues: expect.anything(),
				ok: false,
			});

			expect(getIssueMessage(result.issues)?.format()).toStrictEqual(
				"Expected number, but received string.",
			);
		});

		test("value is not an integer", () => {
			const result = decoder.decodeValue(1.5);

			expect(result).toStrictEqual({
				issues: expect.anything(),
				ok: false,
			});

			expect(getIssueMessage(result.issues)?.format()).toStrictEqual(
				"Expected integer, but received float.",
			);
		});
	});

	describe("literal decoder", () => {
		const decoder = literal("foo");

		test("unexpected type", () => {
			const result = decoder.decodeValue(1);

			expect(result).toStrictEqual({
				issues: expect.anything(),
				ok: false,
			});

			expect(getIssueMessage(result.issues)?.format()).toStrictEqual(
				"Expected string, but received number.",
			);
		});

		test("unexpected value", () => {
			const result = decoder.decodeValue("bar");

			expect(result).toStrictEqual({
				issues: expect.anything(),
				ok: false,
			});

			expect(getIssueMessage(result.issues)?.format()).toStrictEqual(
				'Expected "foo", but received "bar".',
			);
		});

		test("null literal", () => {
			const result = literal(null).decodeValue("foo");

			expect(result).toStrictEqual({
				issues: expect.anything(),
				ok: false,
			});

			expect(getIssueMessage(result.issues)?.format()).toStrictEqual(
				"Expected null, but received string.",
			);
		});
	});

	describe("map decoder", () => {
		const decoder = map(
			(foo, bar) => ({ bar, foo }),
			field("foo", string()),
			field("bar", string()),
		);

		test("unexpected type", () => {
			const result = decoder.decodeValue(1);

			expect(result).toStrictEqual({
				issues: expect.anything(),
				ok: false,
			});

			expect(getIssueMessage(result.issues)?.format()).toStrictEqual(
				"Expected object, but received number.",
			);
		});

		test("missing field", () => {
			const result = decoder.decodeValue({});

			expect(result).toStrictEqual({
				issues: expect.anything(),
				ok: false,
			});

			expect(getIssueMessage(result.issues)?.format()).toStrictEqual(
				'Object property "foo" failed validation.',
			);
		});
	});

	describe("number decoder", () => {
		const decoder = number();

		test("unexpected type", () => {
			const result = decoder.decodeValue("foo");

			expect(result).toStrictEqual({
				issues: expect.anything(),
				ok: false,
			});

			expect(getIssueMessage(result.issues)?.format()).toStrictEqual(
				"Expected number, but received string.",
			);
		});
	});

	describe("object decoder", () => {
		const decoder = object({
			foo: string(),
		});

		test("unexpected type: number", () => {
			const result = decoder.decodeValue(1);

			expect(result).toStrictEqual({
				issues: expect.anything(),
				ok: false,
			});

			expect(getIssueMessage(result.issues)?.format()).toStrictEqual(
				"Expected object, but received number.",
			);
		});

		test("unexpected type: array", () => {
			const result = decoder.decodeValue([1, 2, 3]);

			expect(result).toStrictEqual({
				issues: expect.anything(),
				ok: false,
			});

			expect(getIssueMessage(result.issues)?.format()).toStrictEqual(
				"Expected object, but received array.",
			);
		});

		test("invalid object", () => {
			const result = decoder.decodeValue({ foo: 1 });

			expect(result).toStrictEqual({
				issues: expect.anything(),
				ok: false,
			});

			expect(getIssueMessage(result.issues)?.format()).toStrictEqual(
				"One or more object properties failed validation.",
			);

			expect(getIssueMessage(result.issues?.foo)?.format()).toStrictEqual(
				"Expected string, but received number.",
			);
		});
	});

	describe("oneOrMore decoder", () => {
		const decoder = oneOrMore(string());

		test("unexpected type", () => {
			const result = decoder.decodeValue(1);

			expect(result).toStrictEqual({
				issues: expect.anything(),
				ok: false,
			});

			expect(getIssueMessage(result.issues)?.format()).toStrictEqual(
				"Expected array, but received number.",
			);
		});

		test("empty array", () => {
			const result = decoder.decodeValue([]);

			expect(result).toStrictEqual({
				issues: expect.anything(),
				ok: false,
			});

			expect(getIssueMessage(result.issues)?.format()).toStrictEqual(
				"Expected array length 1, but received 0.",
			);
		});
	});

	describe("record decoder", () => {
		const decoder = record(string(), string());

		test("unexpected type", () => {
			const result = decoder.decodeValue(1);

			expect(result).toStrictEqual({
				issues: expect.anything(),
				ok: false,
			});

			expect(getIssueMessage(result.issues)?.format()).toStrictEqual(
				"Expected object, but received number.",
			);
		});

		test("invalid record", () => {
			const result = decoder.decodeValue({ foo: 1 });

			expect(result).toStrictEqual({
				issues: expect.anything(),
				ok: false,
			});

			expect(getIssueMessage(result.issues)?.format()).toStrictEqual(
				"One or more record properties failed validation.",
			);

			expect(getIssueMessage(result.issues?.foo)?.format()).toStrictEqual(
				"Expected string, but received number.",
			);
		});

		test("invalid record key", () => {
			const keyed = record(union(literal("a"), literal("b")), int());
			const result = keyed.decodeValue({ c: 1 });

			expect(result).toStrictEqual({
				issues: expect.anything(),
				ok: false,
			});

			expect(getIssueMessage(result.issues)?.format()).toStrictEqual(
				'Record key "c" failed validation.',
			);
			expect(Object.keys(result.issues ?? {})).toStrictEqual([]);
		});
	});

	describe("string decoder", () => {
		const decoder = string();

		test("unexpected type", () => {
			const result = decoder.decodeValue(1);

			expect(result).toStrictEqual({
				issues: expect.anything(),
				ok: false,
			});

			expect(getIssueMessage(result.issues)?.format()).toStrictEqual(
				"Expected string, but received number.",
			);
		});
	});

	describe("tuple decoder", () => {
		const decoder = tuple(string(), int());

		test("unexpected type", () => {
			const result = decoder.decodeValue(1);

			expect(result).toStrictEqual({
				issues: expect.anything(),
				ok: false,
			});

			expect(getIssueMessage(result.issues)?.format()).toStrictEqual(
				"Expected array, but received number.",
			);
		});

		test("invalid array length", () => {
			const result = decoder.decodeValue([1]);

			expect(result).toStrictEqual({
				issues: expect.anything(),
				ok: false,
			});

			expect(getIssueMessage(result.issues)?.format()).toStrictEqual(
				"Expected array length 2, but received 1.",
			);
		});

		test("unexpected element type", () => {
			const result = decoder.decodeValue([undefined, 1]);

			expect(result).toStrictEqual({
				issues: expect.anything(),
				ok: false,
			});

			expect(getIssueMessage(result.issues)?.format()).toStrictEqual(
				"One or more array elements failed validation.",
			);

			expect(getIssueMessage(result.issues?.[0])?.format()).toStrictEqual(
				"Expected string, but received undefined.",
			);

			expect(getIssueMessage(result.issues?.[1])?.format()).toStrictEqual(
				undefined,
			);
		});
	});

	describe("union decoder", () => {
		const decoder = union(string(), int());

		test("unexpected type", () => {
			const result = decoder.decodeValue(true);

			expect(result).toStrictEqual({
				issues: expect.anything(),
				ok: false,
			});

			expect(getIssueMessage(result.issues)?.format()).toStrictEqual(
				"None of the union members matched.",
			);

			expect(getIssueMessage(result.issues?.[0])?.format()).toStrictEqual(
				"Expected string, but received boolean.",
			);

			expect(getIssueMessage(result.issues?.[1])?.format()).toStrictEqual(
				"Expected number, but received boolean.",
			);
		});

		describe("nested union", () => {
			const decoder = union(
				literal("foo"),
				union(literal("bar"), literal("baz")),
			);

			test("unexpected type", () => {
				const result = decoder.decodeValue(1);

				expect(result).toStrictEqual({
					issues: expect.anything(),
					ok: false,
				});

				expect(getIssueMessage(result.issues)?.format()).toStrictEqual(
					"None of the union members matched.",
				);

				expect(getIssueMessage(result.issues?.[0])?.format()).toStrictEqual(
					"Expected string, but received number.",
				);

				expect(getIssueMessage(result.issues?.[1])?.format()).toStrictEqual(
					"Expected string, but received number.",
				);

				expect(getIssueMessage(result.issues?.[2])?.format()).toStrictEqual(
					"Expected string, but received number.",
				);
			});
		});
	});

	describe("Decoder methods", () => {
		test("andThen", () => {
			const decoder = string().andThen(() => literal("foo"));

			const result = decoder.decodeValue("bar");

			expect(result).toStrictEqual({
				issues: expect.anything(),
				ok: false,
			});

			expect(getIssueMessage(result.issues)?.format()).toStrictEqual(
				'Expected "foo", but received "bar".',
			);
		});

		test("andThen pipes the original value", () => {
			const decoder = at(["shape", "type"], literal("circle")).andThen((type) =>
				object({
					radius: number(),
					shape: object({
						type: literal(type),
					}),
				}),
			);

			const invalid = decoder.decodeValue({
				radius: "wide",
				shape: { type: "circle" },
			});

			expect(invalid).toStrictEqual({
				issues: expect.anything(),
				ok: false,
			});
			expect(getIssueMessage(invalid.issues)?.format()).toStrictEqual(
				"One or more object properties failed validation.",
			);
			expect(getIssueMessage(invalid.issues?.radius)?.format()).toStrictEqual(
				"Expected number, but received string.",
			);
		});

		test("catch", () => {
			const decoder = string().catch(() => {
				return {
					issues: createIssues("custom", "Custom issue"),
					ok: false,
				};
			});

			const result = decoder.decodeValue(1);

			expect(result).toStrictEqual({
				issues: expect.anything(),
				ok: false,
			});

			expect(getIssueMessage(result.issues)?.format()).toStrictEqual(
				"Custom issue",
			);
		});

		test("map", () => {
			const decoder = string().map((value) => value.toUpperCase());

			const result = decoder.decodeValue(1);

			expect(result).toStrictEqual({
				issues: expect.anything(),
				ok: false,
			});

			expect(getIssueMessage(result.issues)?.format()).toStrictEqual(
				"Expected string, but received number.",
			);
		});
	});

	describe("unflattenIssues", () => {
		test("round-trips object issues", () => {
			const decoder = object({
				foo: string(),
			});
			const result = decoder.decodeValue({ foo: 1 });

			expect(result.ok).toBe(false);
			if (result.ok) return;

			const restored = unflattenIssues(flattenIssues(result.issues));

			expect(getIssueMessage(restored)?.format()).toStrictEqual(
				"One or more object properties failed validation.",
			);
			expect(getIssueMessage(restored.foo)?.format()).toStrictEqual(
				"Expected string, but received number.",
			);
			expect(getIssueMessage(restored.foo)?.message).toStrictEqual(
				"Expected string, but received number.",
			);
		});

		test("round-trips nested object issues", () => {
			const decoder = object({
				foo: object({
					bar: string(),
				}),
			});
			const result = decoder.decodeValue({ foo: { bar: 1 } });

			expect(result.ok).toBe(false);
			if (result.ok) return;

			const restored = unflattenIssues(flattenIssues(result.issues));

			expect(getIssueMessage(restored)?.format()).toStrictEqual(
				"One or more object properties failed validation.",
			);
			expect(getIssueMessage(restored.foo)?.format()).toStrictEqual(
				"One or more object properties failed validation.",
			);
			expect(getIssueMessage(restored.foo?.bar)?.format()).toStrictEqual(
				"Expected string, but received number.",
			);
			expect(getIssueMessage(restored.foo?.bar)?.message).toStrictEqual(
				"Expected string, but received number.",
			);
		});

		test("round-trips array issues", () => {
			const decoder = array(string());
			const result = decoder.decodeValue([1, true]);

			expect(result.ok).toBe(false);
			if (result.ok) return;

			const restored = unflattenIssues(flattenIssues(result.issues));

			expect(getIssueMessage(restored)?.format()).toStrictEqual(
				"One or more array elements failed validation.",
			);
			expect(getIssueMessage(restored[0])?.format()).toStrictEqual(
				"Expected string, but received number.",
			);
			expect(getIssueMessage(restored[1])?.format()).toStrictEqual(
				"Expected string, but received boolean.",
			);
		});

		test("round-trips union issues", () => {
			const decoder = union(string(), int());
			const result = decoder.decodeValue(true);

			expect(result.ok).toBe(false);
			if (result.ok) return;

			const restored = unflattenIssues(flattenIssues(result.issues));

			expect(restored).toBeInstanceOf(Array);

			expect(getIssueMessage(restored)?.format()).toStrictEqual(
				"None of the union members matched.",
			);
			expect(getIssueMessage(restored[0])?.format()).toStrictEqual(
				"Expected string, but received boolean.",
			);
			expect(getIssueMessage(restored[1])?.format()).toStrictEqual(
				"Expected number, but received boolean.",
			);
		});

		test("round-trips union issues nested in an object", () => {
			const decoder = object({
				union: union(string(), int(), object({ foo: string() })),
			});
			const result = decoder.decodeValue({ union: { foo: 1 } });

			expect(result.ok).toBe(false);
			if (result.ok) return;

			expect(result.issues.union).toBeInstanceOf(Array);

			const restored = unflattenIssues(flattenIssues(result.issues));

			expect(restored.union).toBeInstanceOf(Array);
			expect(getIssueMessage(restored)?.format()).toStrictEqual(
				"One or more object properties failed validation.",
			);
			expect(getIssueMessage(restored.union)?.format()).toStrictEqual(
				"None of the union members matched.",
			);
			expect(getIssueMessage(restored.union?.[0])?.format()).toStrictEqual(
				"Expected string, but received object.",
			);
			expect(getIssueMessage(restored.union?.[1])?.format()).toStrictEqual(
				"Expected number, but received object.",
			);
			expect(getIssueMessage(restored.union?.[2])?.format()).toStrictEqual(
				"One or more object properties failed validation.",
			);
			const objectMember = restored.union?.[2] as undefined | UnflattenedIssues;
			expect(getIssueMessage(objectMember?.foo)?.format()).toStrictEqual(
				"Expected string, but received number.",
			);
		});

		test("round-trips nested issues on each union member", () => {
			const decoder = union(
				object({ city: string(), name: string() }),
				object({ age: int() }),
			);
			const result = decoder.decodeValue({ city: true, name: 1 });

			expect(result.ok).toBe(false);
			if (result.ok) return;

			const restored = unflattenIssues(flattenIssues(result.issues));

			expect(restored).toBeInstanceOf(Array);
			expect(getIssueMessage(restored)?.format()).toStrictEqual(
				"None of the union members matched.",
			);
			expect(getIssueMessage(restored[0])?.format()).toStrictEqual(
				"One or more object properties failed validation.",
			);
			expect(getIssueMessage(restored[1])?.format()).toStrictEqual(
				"One or more object properties failed validation.",
			);

			const nameMember = restored[0] as undefined | UnflattenedIssues;
			const ageMember = restored[1] as undefined | UnflattenedIssues;
			expect(getIssueMessage(nameMember?.name)?.format()).toStrictEqual(
				"Expected string, but received number.",
			);
			expect(getIssueMessage(nameMember?.city)?.format()).toStrictEqual(
				"Expected string, but received boolean.",
			);
			expect(getIssueMessage(ageMember?.age)?.format()).toStrictEqual(
				"Expected number, but received undefined.",
			);
		});

		test("round-trips primitive issues", () => {
			const decoder = string();
			const result = decoder.decodeValue(1);

			expect(result.ok).toBe(false);
			if (result.ok) return;

			const restored = unflattenIssues(flattenIssues(result.issues));

			expect(getIssueMessage(restored)?.format()).toStrictEqual(
				"Expected string, but received number.",
			);
			expect(getIssueMessage(restored)?.message).toStrictEqual(
				"Expected string, but received number.",
			);
		});

		test("accepts PathSegment objects", () => {
			const restored = unflattenIssues([
				{ message: "root failed", path: undefined },
				{ message: "nested failed", path: [{ key: "foo" }] },
			]);

			expect(getIssueMessage(restored)?.format()).toStrictEqual("root failed");
			expect(getIssueMessage(restored.foo)?.format()).toStrictEqual(
				"nested failed",
			);
		});

		test("reuses the same unflattened issues", () => {
			const decoder = object({
				bar: string(),
				foo: string(),
			});
			const firstResult = decoder.decodeValue({ bar: true, foo: 1 });
			const secondResult = decoder.decodeValue({ bar: true, foo: 1 });

			expect(firstResult.ok).toBe(false);
			expect(secondResult.ok).toBe(false);
			if (firstResult.ok || secondResult.ok) return;

			const first = unflattenIssues(flattenIssues(firstResult.issues));
			const second = unflattenIssues(flattenIssues(secondResult.issues));

			expect(second).toBe(first);
			expect(second.bar).toBe(first.bar);
			expect(second.foo).toBe(first.foo);
			expect(second).not.toBe(firstResult.issues);
			expect(getIssueMessage(second)?.message).toStrictEqual(
				"One or more object properties failed validation.",
			);
			expect(getIssueMessage(second.foo)?.message).toStrictEqual(
				"Expected string, but received number.",
			);
		});

		test("reuses equal formatted leaves", () => {
			const leaf = unflattenIssues([
				{ message: "Expected string, but received number." },
			]);
			const nested = unflattenIssues([
				{ message: "One or more object properties failed validation." },
				{
					message: "Expected string, but received number.",
					path: ["bar"],
				},
				{
					message: "Expected string, but received number.",
					path: ["foo"],
				},
			]);

			expect(nested.bar).toBe(leaf);
			expect(nested.foo).toBe(leaf);
			expect(getIssueMessage(nested.foo)).toBe(getIssueMessage(leaf));
		});

		test("reuses issues when path segments are normalized", () => {
			const fromKey = unflattenIssues([
				{ message: "nested failed", path: [{ key: "foo" }] },
			]);
			const fromString = unflattenIssues([
				{ message: "nested failed", path: ["foo"] },
			]);
			const fromIndex = unflattenIssues([
				{ message: "item failed", path: [0] },
			]);
			const fromIndexString = unflattenIssues([
				{ message: "item failed", path: ["0"] },
			]);

			expect(fromString).toBe(fromKey);
			expect(fromIndexString).toBe(fromIndex);
		});

		test("reuses object issues when flattened entries are reordered", () => {
			const first = unflattenIssues([
				{ message: "root" },
				{ message: "a", path: ["a"] },
				{ message: "b", path: ["b"] },
			]);
			const second = unflattenIssues([
				{ message: "root" },
				{ message: "b", path: ["b"] },
				{ message: "a", path: ["a"] },
			]);

			expect(second).toBe(first);
			expect(second.a).toBe(first.a);
		});

		test("does not reuse a different union member order", () => {
			const forward = unflattenIssues([
				{ message: "union" },
				{ message: "string" },
				{ message: "number" },
			]);
			const backward = unflattenIssues([
				{ message: "union" },
				{ message: "number" },
				{ message: "string" },
			]);
			const again = unflattenIssues([
				{ message: "union" },
				{ message: "string" },
				{ message: "number" },
			]);

			expect(forward).toBeInstanceOf(Array);
			expect(again).toBe(forward);
			expect(backward).not.toBe(forward);
		});
	});
});
