import { describe, expect, test } from "vitest";
import {
	type Decoder,
	OutputSchemaAccessError,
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
	lazy,
	literal,
	map,
	nullable,
	number,
	object,
	oneOrMore,
	optional,
	record,
	string,
	succeed,
	tuple,
	union,
	value,
} = katabamiDecoder;

describe("getInputSchema", () => {
	describe("array", () => {
		test("sync", () => {
			expect(array(int()).getInputSchema()).toEqual({
				element: { kind: "integer" },
				kind: "array",
			});
		});

		test("async", () => {
			const decoder = array(
				int().andThen((value) => {
					return new Promise<Decoder<typeof value, typeof value, never>>(
						(resolve) => resolve(succeed(value)),
					);
				}),
			);

			expect(decoder.getInputSchema()).toEqual({
				element: { kind: "integer" },
				kind: "array",
			});
			expect(() => decoder.getOutputSchema()).toThrow(OutputSchemaAccessError);
		});
	});

	test("at", () => {
		const decoder = at(["person", "name"], string());

		expect(decoder.getInputSchema()).toEqual({
			key: "person",
			kind: "field",
			schema: {
				key: "name",
				kind: "field",
				schema: { kind: "string" },
			},
		});
		expect(decoder.getOutputSchema()).toEqual({ kind: "string" });
	});

	test("field and index", () => {
		const name = field("name", string());
		const first = index(0, int());

		expect(name.getInputSchema()).toEqual({
			key: "name",
			kind: "field",
			schema: { kind: "string" },
		});
		expect(name.getOutputSchema()).toEqual({ kind: "string" });
		expect(first.getInputSchema()).toEqual({
			index: 0,
			kind: "index",
			schema: { kind: "integer" },
		});
		expect(first.getOutputSchema()).toEqual({ kind: "integer" });
	});

	test("array of field uses the inner schema as output", () => {
		const decoder = array(field("name", string()));

		expect(decoder.getInputSchema()).toEqual({
			element: {
				key: "name",
				kind: "field",
				schema: { kind: "string" },
			},
			kind: "array",
		});
		expect(decoder.getOutputSchema()).toEqual({
			element: { kind: "string" },
			kind: "array",
		});
	});

	test("lazy", () => {
		const decoder = lazy(() => object({ name: string() }));

		expect(decoder.getInputSchema()).toEqual({
			kind: "object",
			properties: {
				name: { kind: "string" },
			},
		});
	});

	test("lazy async", async () => {
		const decoder = lazy(() => Promise.resolve(object({ name: string() })));

		await expect(decoder.getInputSchema()).resolves.toEqual({
			kind: "object",
			properties: {
				name: { kind: "string" },
			},
		});
		await expect(decoder.getOutputSchema()).resolves.toEqual(
			await decoder.getInputSchema(),
		);
	});

	test("lazy forwards a field output schema", () => {
		const decoder = lazy(() => field("name", string()));

		expect(decoder.getOutputSchema()).toEqual({ kind: "string" });
	});

	test("literal", () => {
		expect(literal("foo").getInputSchema()).toEqual({
			kind: "literal",
			value: "foo",
		});
		expect(literal(null).getInputSchema()).toEqual({
			kind: "literal",
			value: null,
		});
	});

	test("map", () => {
		const decoder = map(
			(name, age) => ({ age, name }),
			field("name", string()),
			field("age", int()),
		);

		expect(decoder.getInputSchema()).toEqual({
			kind: "map",
			schemas: [
				{
					key: "name",
					kind: "field",
					schema: { kind: "string" },
				},
				{
					key: "age",
					kind: "field",
					schema: { kind: "integer" },
				},
			],
		});
		expect(decoder.getOutputSchema()).toEqual(decoder.getInputSchema());
	});

	test("map and andThen keep the input schema and block the output schema", () => {
		const mapped = string().map((value) => value.length);
		const decoder = mapped.andThen((length) => succeed(length));

		expect(mapped.getInputSchema()).toEqual({ kind: "string" });
		expect(() => mapped.getOutputSchema()).toThrow(OutputSchemaAccessError);
		expect(decoder.getInputSchema()).toEqual({ kind: "string" });
		expect(() => decoder.getOutputSchema()).toThrow(OutputSchemaAccessError);
	});

	test("nullable", () => {
		expect(nullable(string()).getInputSchema()).toEqual({
			kind: "nullable",
			schema: { kind: "string" },
		});
	});

	describe("object", () => {
		test("sync", () => {
			expect(
				object({
					age: int(),
					name: string(),
				}).getInputSchema(),
			).toEqual({
				kind: "object",
				properties: {
					age: { kind: "integer" },
					name: { kind: "string" },
				},
			});
		});

		test("async", () => {
			const decoder = object({
				age: int().andThen((value) => {
					return new Promise<Decoder<typeof value, typeof value, never>>(
						(resolve) => resolve(succeed(value)),
					);
				}),
				name: string(),
			});

			expect(decoder.getInputSchema()).toEqual({
				kind: "object",
				properties: {
					age: { kind: "integer" },
					name: { kind: "string" },
				},
			});
			expect(() => decoder.getOutputSchema()).toThrow(OutputSchemaAccessError);
		});

		test("output schema fails when a property is mapped", () => {
			const decoder = object({
				name: string().map((value) => value.length),
			});

			expect(decoder.getInputSchema()).toEqual({
				kind: "object",
				properties: {
					name: { kind: "string" },
				},
			});
			expect(() => decoder.getOutputSchema()).toThrow(OutputSchemaAccessError);
		});
	});

	describe("oneOrMore", () => {
		test("sync", () => {
			expect(oneOrMore(int()).getInputSchema()).toEqual({
				element: { kind: "integer" },
				kind: "array",
				minItems: 1,
			});
		});

		test("async", () => {
			const decoder = oneOrMore(
				int().andThen((value) => {
					return new Promise<Decoder<typeof value, typeof value, never>>(
						(resolve) => resolve(succeed(value)),
					);
				}),
			);

			expect(decoder.getInputSchema()).toEqual({
				element: { kind: "integer" },
				kind: "array",
				minItems: 1,
			});
			expect(() => decoder.getOutputSchema()).toThrow(OutputSchemaAccessError);
		});
	});

	test("optional", () => {
		expect(optional(string()).getInputSchema()).toEqual({
			kind: "optional",
			schema: { kind: "string" },
		});
	});

	test("primitives", () => {
		const cases = [boolean(), failed(), int(), number(), string(), value()];

		for (const decoder of cases) {
			expect(decoder.getOutputSchema()).toEqual(decoder.getInputSchema());
		}
		expect(boolean().getInputSchema()).toEqual({ kind: "boolean" });
		expect(failed().getInputSchema()).toEqual({ kind: "never" });
		expect(int().getInputSchema()).toEqual({ kind: "integer" });
		expect(number().getInputSchema()).toEqual({ kind: "number" });
		expect(string().getInputSchema()).toEqual({ kind: "string" });
		expect(value().getInputSchema()).toEqual({ kind: "unknown" });
	});

	describe("record", () => {
		test("sync", () => {
			expect(record(string(), int()).getInputSchema()).toEqual({
				key: { kind: "string" },
				kind: "record",
				value: { kind: "integer" },
			});
		});

		test("async", () => {
			const decoder = record(
				string(),
				int().andThen((value) => {
					return new Promise<Decoder<typeof value, typeof value, never>>(
						(resolve) => resolve(succeed(value)),
					);
				}),
			);

			expect(decoder.getInputSchema()).toEqual({
				key: { kind: "string" },
				kind: "record",
				value: { kind: "integer" },
			});
			expect(() => decoder.getOutputSchema()).toThrow(OutputSchemaAccessError);
		});
	});

	test("tuple", () => {
		const decoder = tuple(string(), int());

		expect(decoder.getInputSchema()).toEqual({
			elements: [{ kind: "string" }, { kind: "integer" }],
			kind: "tuple",
		});
		expect(decoder.getOutputSchema()).toEqual(decoder.getInputSchema());
	});

	test("union", () => {
		const decoder = union(string(), int());

		expect(decoder.getInputSchema()).toEqual({
			kind: "union",
			variants: [{ kind: "string" }, { kind: "integer" }],
		});
		expect(decoder.getOutputSchema()).toEqual(decoder.getInputSchema());
		expect(() =>
			union(
				string().map((value) => value.length),
				int(),
			).getOutputSchema(),
		).toThrow(OutputSchemaAccessError);
	});

	test("input and output schemas match unless extraction or mapping changes them", () => {
		const cases = [
			array(int()),
			literal("foo"),
			nullable(string()),
			object({ age: int(), name: string() }),
			oneOrMore(int()),
			optional(string()),
			record(string(), int()),
		];

		for (const decoder of cases) {
			expect(decoder.getOutputSchema()).toEqual(decoder.getInputSchema());
		}
	});
});
