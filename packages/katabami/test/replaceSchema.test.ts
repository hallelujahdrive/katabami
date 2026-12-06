import { describe, expect, test } from "vitest";
import {
	type Decoder,
	OutputSchemaAccessError,
	decoder as katabamiDecoder,
} from "../src";
import { replaceSchema } from "../src/dev";

const { array, failed, int, lazy, object, string, succeed } = katabamiDecoder;

describe("replaceSchema", () => {
	test("replaces getInputSchema without changing decode", () => {
		const decoder = replaceSchema(string(), {
			format: "date-time",
			kind: "string",
		});

		expect(decoder.getInputSchema()).toEqual({
			format: "date-time",
			kind: "string",
		});
		expect(decoder.getOutputSchema()).toEqual(decoder.getInputSchema());
		expect(decoder.decodeValue("2020-01-01T00:00:00Z")).toEqual({
			ok: true,
			value: "2020-01-01T00:00:00Z",
		});
		expect(decoder.decodeValue(1).ok).toBe(false);
	});

	test("map, andThen, and catch keep the replaced schema", () => {
		const decoder = replaceSchema(string(), {
			format: "date-time",
			kind: "string",
		})
			.map((value) => new Date(value))
			.andThen((value) =>
				Number.isNaN(value.getTime()) ? failed() : succeed(value),
			)
			.catch((issues) => ({ issues, ok: false }));

		expect(decoder.getInputSchema()).toEqual({
			format: "date-time",
			kind: "string",
		});
		expect(() => decoder.getOutputSchema()).toThrow(OutputSchemaAccessError);
	});

	test("replaces input and output schemas separately", () => {
		const { field, string } = katabamiDecoder;
		const decoder = replaceSchema(field("name", string()), {
			input: { kind: "unknown" },
			output: { format: "date-time", kind: "string" },
		});

		expect(decoder.getInputSchema()).toEqual({ kind: "unknown" });
		expect(decoder.getOutputSchema()).toEqual({
			format: "date-time",
			kind: "string",
		});
	});

	test("replacing one side keeps the other", () => {
		const { field, string } = katabamiDecoder;
		const inputOnly = replaceSchema(field("name", string()), {
			input: { kind: "unknown" },
		});
		const outputOnly = replaceSchema(
			string().map((value) => value.length),
			{
				output: { kind: "integer" },
			},
		);

		expect(inputOnly.getInputSchema()).toEqual({ kind: "unknown" });
		expect(inputOnly.getOutputSchema()).toEqual({ kind: "string" });
		expect(outputOnly.getInputSchema()).toEqual({ kind: "string" });
		expect(outputOnly.getOutputSchema()).toEqual({ kind: "integer" });
	});

	test("nested object getInputSchema includes replaced child schema", () => {
		const date = replaceSchema(string(), {
			format: "date-time",
			kind: "string",
		});
		const decoder = object({
			at: date,
			count: int(),
		});

		expect(decoder.getInputSchema()).toEqual({
			kind: "object",
			properties: {
				at: { format: "date-time", kind: "string" },
				count: { kind: "integer" },
			},
		});
	});

	test("preserves async decode", async () => {
		const decoder = replaceSchema(
			string().andThen((value) => {
				return new Promise<Decoder<string, string, never>>((resolve) =>
					resolve(succeed(value)),
				);
			}),
			{ kind: "string", minLength: 1 },
		);

		await expect(decoder.decodeValue("ab")).resolves.toEqual({
			ok: true,
			value: "ab",
		});
		expect(decoder.getInputSchema()).toEqual({
			kind: "string",
			minLength: 1,
		});
		expect(decoder.getOutputSchema()).toEqual(decoder.getInputSchema());
	});

	test("makes schema resolution sync when replacing an async schema", () => {
		const decoder = replaceSchema(
			lazy(() => Promise.resolve(array(string()))),
			{
				element: { kind: "string" },
				kind: "array",
				minItems: 1,
			},
		);

		expect(decoder.getInputSchema()).toEqual({
			element: { kind: "string" },
			kind: "array",
			minItems: 1,
		});
		expect(decoder.getOutputSchema()).toEqual(decoder.getInputSchema());
	});

	test("replacing only the input of an async schema keeps output async", async () => {
		const decoder = replaceSchema(
			lazy(() => Promise.resolve(array(string()))),
			{ input: { kind: "string" } },
		);

		expect(decoder.getInputSchema()).toEqual({ kind: "string" });
		await expect(decoder.getOutputSchema()).resolves.toEqual({
			element: { kind: "string" },
			kind: "array",
		});
	});

	test("throws for non-decoders", () => {
		expect(() =>
			replaceSchema({ getInputSchema: () => ({ kind: "string" }) } as never, {
				kind: "string",
			}),
		).toThrow("Expected a Katabami Decoder");
	});
});
