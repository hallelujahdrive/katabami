import * as k from "katabami";
import { replaceSchema } from "katabami/dev";
import { describe, expect, test } from "vitest";
import {
	type StandardJSONSchemaV1,
	toJsonSchema,
	toStandardJsonSchema,
} from "../src";

describe("toJsonSchema", () => {
	test("accepts CodecSchema directly", () => {
		expect(toJsonSchema({ kind: "string" })).toEqual({
			$schema: "https://json-schema.org/draft/2020-12/schema",
			type: "string",
		});
	});

	test("converts array constraints", () => {
		expect(
			toJsonSchema({
				element: { kind: "string" },
				kind: "array",
				maxItems: 5,
				minItems: 1,
				uniqueItems: true,
			}),
		).toEqual({
			$schema: "https://json-schema.org/draft/2020-12/schema",
			items: { type: "string" },
			maxItems: 5,
			minItems: 1,
			type: "array",
			uniqueItems: true,
		});
	});

	test("converts literals by target", () => {
		expect(toJsonSchema(k.decoder.literal("foo"))).toEqual({
			$schema: "https://json-schema.org/draft/2020-12/schema",
			const: "foo",
		});
		expect(
			toJsonSchema(k.decoder.literal("foo"), { target: "openapi-3.0" }),
		).toEqual({
			enum: ["foo"],
		});
		expect(toJsonSchema(k.decoder.literal(null))).toEqual({
			$schema: "https://json-schema.org/draft/2020-12/schema",
			const: null,
		});
		expect(
			toJsonSchema(k.decoder.literal(null), { target: "openapi-3.0" }),
		).toEqual({
			enum: [null],
		});
	});

	test("converts map of fields to an object schema", () => {
		const decoder = k.decoder.map(
			(name, age) => ({ age, name }),
			k.decoder.field("name", k.decoder.string()),
			k.decoder.field("age", k.decoder.int()),
		);

		expect(toJsonSchema(decoder)).toEqual({
			$schema: "https://json-schema.org/draft/2020-12/schema",
			properties: {
				age: { type: "integer" },
				name: { type: "string" },
			},
			required: ["name", "age"],
			type: "object",
		});
	});

	test("converts nested at fields", () => {
		expect(
			toJsonSchema(k.decoder.at(["person", "name"], k.decoder.string())),
		).toEqual({
			$schema: "https://json-schema.org/draft/2020-12/schema",
			properties: {
				person: {
					properties: {
						name: { type: "string" },
					},
					required: ["name"],
					type: "object",
				},
			},
			required: ["person"],
			type: "object",
		});
	});

	test("converts nullable as required null union", () => {
		expect(toJsonSchema(k.decoder.nullable(k.decoder.string()))).toEqual({
			$schema: "https://json-schema.org/draft/2020-12/schema",
			type: ["string", "null"],
		});
		expect(
			toJsonSchema(k.decoder.nullable(k.decoder.string()), {
				target: "openapi-3.0",
			}),
		).toEqual({
			nullable: true,
			type: "string",
		});
		expect(
			toJsonSchema(
				k.decoder.object({
					age: k.decoder.int(),
					name: k.decoder.nullable(k.decoder.string()),
				}),
			),
		).toEqual({
			$schema: "https://json-schema.org/draft/2020-12/schema",
			properties: {
				age: { type: "integer" },
				name: { type: ["string", "null"] },
			},
			required: ["age", "name"],
			type: "object",
		});
	});

	test("converts numeric constraints by target", () => {
		const schema = {
			exclusiveMinimum: 0,
			kind: "number",
			maximum: 10,
			minimum: 1,
			multipleOf: 0.5,
		} as const;

		expect(toJsonSchema(schema)).toEqual({
			$schema: "https://json-schema.org/draft/2020-12/schema",
			exclusiveMinimum: 0,
			maximum: 10,
			minimum: 1,
			multipleOf: 0.5,
			type: "number",
		});
		expect(toJsonSchema(schema, { target: "openapi-3.0" })).toEqual({
			exclusiveMinimum: true,
			maximum: 10,
			minimum: 0,
			multipleOf: 0.5,
			type: "number",
		});
	});

	test("converts object, array, record, tuple, and union", () => {
		expect(
			toJsonSchema(
				k.decoder.object({
					age: k.decoder.int(),
					name: k.decoder.optional(k.decoder.string()),
				}),
			),
		).toEqual({
			$schema: "https://json-schema.org/draft/2020-12/schema",
			properties: {
				age: { type: "integer" },
				name: { type: ["string", "null"] },
			},
			required: ["age"],
			type: "object",
		});

		expect(toJsonSchema(k.decoder.array(k.decoder.string()))).toEqual({
			$schema: "https://json-schema.org/draft/2020-12/schema",
			items: { type: "string" },
			type: "array",
		});

		expect(toJsonSchema(k.decoder.oneOrMore(k.decoder.string()))).toEqual({
			$schema: "https://json-schema.org/draft/2020-12/schema",
			items: { type: "string" },
			minItems: 1,
			type: "array",
		});

		expect(
			toJsonSchema(k.decoder.record(k.decoder.string(), k.decoder.int())),
		).toEqual({
			$schema: "https://json-schema.org/draft/2020-12/schema",
			additionalProperties: { type: "integer" },
			propertyNames: { type: "string" },
			type: "object",
		});

		expect(
			toJsonSchema(k.decoder.record(k.decoder.string(), k.decoder.int()), {
				target: "openapi-3.0",
			}),
		).toEqual({
			additionalProperties: { type: "integer" },
			type: "object",
		});

		expect(
			toJsonSchema(k.decoder.tuple(k.decoder.string(), k.decoder.int())),
		).toEqual({
			$schema: "https://json-schema.org/draft/2020-12/schema",
			items: false,
			prefixItems: [{ type: "string" }, { type: "integer" }],
			type: "array",
		});

		expect(
			toJsonSchema(k.decoder.tuple(k.decoder.string(), k.decoder.int()), {
				target: "draft-07",
			}),
		).toEqual({
			$schema: "http://json-schema.org/draft-07/schema#",
			additionalItems: false,
			items: [{ type: "string" }, { type: "integer" }],
			maxItems: 2,
			minItems: 2,
			type: "array",
		});

		expect(
			toJsonSchema(k.decoder.tuple(k.decoder.string(), k.decoder.int()), {
				target: "openapi-3.0",
			}),
		).toEqual({
			items: {
				anyOf: [{ type: "string" }, { type: "integer" }],
			},
			maxItems: 2,
			minItems: 2,
			type: "array",
		});

		expect(
			toJsonSchema(k.decoder.union(k.decoder.string(), k.decoder.int())),
		).toEqual({
			$schema: "https://json-schema.org/draft/2020-12/schema",
			anyOf: [{ type: "string" }, { type: "integer" }],
		});
	});

	test("converts optional and openapi nullable", () => {
		expect(toJsonSchema(k.decoder.optional(k.decoder.string()))).toEqual({
			$schema: "https://json-schema.org/draft/2020-12/schema",
			type: ["string", "null"],
		});
		expect(
			toJsonSchema(k.decoder.optional(k.decoder.string()), {
				target: "openapi-3.0",
			}),
		).toEqual({
			nullable: true,
			type: "string",
		});
	});

	test("converts primitives", () => {
		expect(toJsonSchema(k.decoder.string())).toEqual({
			$schema: "https://json-schema.org/draft/2020-12/schema",
			type: "string",
		});
		expect(toJsonSchema(k.decoder.boolean(), { target: "draft-07" })).toEqual({
			$schema: "http://json-schema.org/draft-07/schema#",
			type: "boolean",
		});
		expect(toJsonSchema(k.decoder.int(), { target: "openapi-3.0" })).toEqual({
			type: "integer",
		});
		expect(toJsonSchema(k.decoder.number())).toEqual({
			$schema: "https://json-schema.org/draft/2020-12/schema",
			type: "number",
		});
		expect(toJsonSchema(k.decoder.value())).toEqual({
			$schema: "https://json-schema.org/draft/2020-12/schema",
		});
		expect(toJsonSchema(k.decoder.failed())).toEqual({
			$schema: "https://json-schema.org/draft/2020-12/schema",
			not: {},
		});
	});

	test("converts replaceSchema constraints inside objects", () => {
		const date = replaceSchema(k.decoder.string(), {
			format: "date-time",
			kind: "string",
		});

		expect(
			toJsonSchema(
				k.decoder.object({
					at: date,
					count: k.decoder.int(),
				}),
			),
		).toEqual({
			$schema: "https://json-schema.org/draft/2020-12/schema",
			properties: {
				at: { format: "date-time", type: "string" },
				count: { type: "integer" },
			},
			required: ["at", "count"],
			type: "object",
		});
	});

	test("converts string constraints", () => {
		expect(
			toJsonSchema({
				format: "date-time",
				kind: "string",
				maxLength: 32,
				minLength: 1,
				pattern: "^[a-z]+$",
			}),
		).toEqual({
			$schema: "https://json-schema.org/draft/2020-12/schema",
			format: "date-time",
			maxLength: 32,
			minLength: 1,
			pattern: "^[a-z]+$",
			type: "string",
		});
	});

	test("accepts an encoder", () => {
		expect(toJsonSchema(k.encoder.string())).toEqual({
			$schema: "https://json-schema.org/draft/2020-12/schema",
			type: "string",
		});
		expect(
			toJsonSchema(
				k.encoder.field<{ name: string }>()("name", k.encoder.string()),
				{ io: "output" },
			),
		).toEqual({
			$schema: "https://json-schema.org/draft/2020-12/schema",
			type: "string",
		});
	});

	test("throws for async schemas", () => {
		const decoder = k.decoder.lazy(() =>
			Promise.resolve(k.decoder.object({ name: k.decoder.string() })),
		);
		const encoder = k.encoder.lazy(() =>
			Promise.resolve(k.encoder.object({ name: k.encoder.string() })),
		);

		expect(() => toJsonSchema(decoder)).toThrow(/Async CodecSchema/);
		expect(() => toJsonSchema(encoder)).toThrow(/Async CodecSchema/);
	});

	test("throws for unsupported targets", () => {
		expect(() =>
			toJsonSchema(k.decoder.string(), { target: "draft-04" }),
		).toThrow("Unsupported target: draft-04");
	});
});

describe("toStandardJsonSchema", () => {
	test("implements StandardJSONSchemaV1", () => {
		const schema = toStandardJsonSchema(k.decoder.string());

		expect(schema).toSatisfy(
			(value: unknown): value is StandardJSONSchemaV1 =>
				typeof value === "object" &&
				value !== null &&
				"~standard" in value &&
				typeof (value as StandardJSONSchemaV1)["~standard"].jsonSchema
					?.input === "function",
		);

		expect(
			schema["~standard"].jsonSchema.input({ target: "draft-2020-12" }),
		).toEqual({
			$schema: "https://json-schema.org/draft/2020-12/schema",
			type: "string",
		});
		expect(
			schema["~standard"].jsonSchema.output({ target: "draft-07" }),
		).toEqual({
			$schema: "http://json-schema.org/draft-07/schema#",
			type: "string",
		});
	});

	test("uses the inner schema as field and at output", () => {
		const field = toStandardJsonSchema(
			k.decoder.field("name", k.decoder.string()),
		);
		const nested = toStandardJsonSchema(
			k.decoder.at(["person", "name"], k.decoder.string()),
		);

		expect(
			field["~standard"].jsonSchema.input({ target: "draft-2020-12" }),
		).toEqual({
			$schema: "https://json-schema.org/draft/2020-12/schema",
			properties: {
				name: { type: "string" },
			},
			required: ["name"],
			type: "object",
		});
		expect(
			field["~standard"].jsonSchema.output({ target: "draft-2020-12" }),
		).toEqual({
			$schema: "https://json-schema.org/draft/2020-12/schema",
			type: "string",
		});
		expect(
			nested["~standard"].jsonSchema.output({ target: "draft-2020-12" }),
		).toEqual({
			$schema: "https://json-schema.org/draft/2020-12/schema",
			type: "string",
		});
		expect(
			toJsonSchema(k.decoder.at(["person", "name"], k.decoder.string()), {
				io: "output",
			}),
		).toEqual({
			$schema: "https://json-schema.org/draft/2020-12/schema",
			type: "string",
		});
	});

	test("output schema is inaccessible after map and andThen", () => {
		const mapped = k.decoder.string().map((value) => value.length);
		const continued = mapped.andThen((length) => k.decoder.succeed(length));

		expect(toJsonSchema(mapped)).toEqual({
			$schema: "https://json-schema.org/draft/2020-12/schema",
			type: "string",
		});
		expect(() => toJsonSchema(mapped, { io: "output" })).toThrow(
			k.OutputSchemaAccessError,
		);
		expect(() =>
			toStandardJsonSchema(continued)["~standard"].jsonSchema.output({
				target: "draft-2020-12",
			}),
		).toThrow(k.OutputSchemaAccessError);
	});

	test("preserves Standard Schema validate", () => {
		const schema = toStandardJsonSchema(k.decoder.string());
		const ok = schema["~standard"].validate("hello");
		const ng = schema["~standard"].validate(1);

		expect(ok).toEqual({ value: "hello" });
		expect(ng).toMatchObject({
			issues: expect.arrayContaining([
				expect.objectContaining({ message: expect.any(String) }),
			]),
		});
	});

	test("accepts an encoder", () => {
		const schema = toStandardJsonSchema(k.encoder.string());
		const mapped = k.encoder.string().map((value) => value.length);

		expect(
			schema["~standard"].jsonSchema.input({ target: "draft-2020-12" }),
		).toEqual({
			$schema: "https://json-schema.org/draft/2020-12/schema",
			type: "string",
		});
		expect(schema["~standard"].validate("hello")).toEqual({
			value: "hello",
		});
		expect(toJsonSchema(mapped)).toEqual({
			$schema: "https://json-schema.org/draft/2020-12/schema",
			type: "string",
		});
		expect(() => toJsonSchema(mapped, { io: "output" })).toThrow(
			k.OutputSchemaAccessError,
		);
		expect(() =>
			toStandardJsonSchema(mapped)["~standard"].jsonSchema.output({
				target: "draft-2020-12",
			}),
		).toThrow(k.OutputSchemaAccessError);
	});
});
