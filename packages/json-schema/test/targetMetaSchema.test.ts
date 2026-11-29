import {
	type SchemaObject,
	validate,
} from "@hyperjump/json-schema/draft-2020-12";
import "@hyperjump/json-schema/draft-07";
import { BASIC } from "@hyperjump/json-schema/experimental";
import "@hyperjump/json-schema/openapi-3-0";
import * as k from "katabami";
import { replaceSchema } from "katabami/dev";
import { describe, expect, test } from "vitest";
import { toJsonSchema, toStandardJsonSchema } from "../src";
import {
	type JsonSchema,
	SUPPORTED_TARGETS,
	type SupportedTarget,
} from "../src/types/jsonSchema";

const META_SCHEMA_URI = {
	"draft-07": "http://json-schema.org/draft-07/schema#",
	"draft-2020-12": "https://json-schema.org/draft/2020-12/schema",
	"openapi-3.0": "https://spec.openapis.org/oas/3.0/dialect",
} as const satisfies Record<SupportedTarget, string>;

const fixtures: Record<string, Parameters<typeof toJsonSchema>[0]> = {
	array: k.decoder.array(k.decoder.string()),
	arrayConstraints: {
		element: { kind: "string" },
		kind: "array",
		maxItems: 5,
		minItems: 1,
		uniqueItems: true,
	},
	at: k.decoder.at(["person", "name"], k.decoder.string()),
	boolean: k.decoder.boolean(),
	decoderSchema: { kind: "string" },
	field: k.decoder.field("name", k.decoder.string()),
	fieldNullable: k.decoder.field(
		"name",
		k.decoder.nullable(k.decoder.string()),
	),
	fieldOptional: k.decoder.field(
		"name",
		k.decoder.optional(k.decoder.string()),
	),
	index: k.decoder.index(1, k.decoder.int()),
	integer: k.decoder.int(),
	integerConstraints: {
		exclusiveMaximum: 100,
		kind: "integer",
		minimum: 0,
		multipleOf: 2,
	},
	literal: k.decoder.literal("foo"),
	literalNull: k.decoder.literal(null),
	mapAllOf: k.decoder.map(
		(name, age) => [name, age] as const,
		k.decoder.string(),
		k.decoder.int(),
	),
	mapFields: k.decoder.map(
		(name, age) => ({ age, name }),
		k.decoder.field("name", k.decoder.string()),
		k.decoder.field("age", k.decoder.int()),
	),
	nestedObject: k.decoder.object({
		items: k.decoder.array(k.decoder.string()),
		user: k.decoder.object({
			age: k.decoder.int(),
			name: k.decoder.optional(k.decoder.string()),
		}),
	}),
	never: k.decoder.failed(),
	nullable: k.decoder.nullable(k.decoder.string()),
	nullableUnion: k.decoder.nullable(
		k.decoder.union(k.decoder.string(), k.decoder.int()),
	),
	number: k.decoder.number(),
	numberExclusive: {
		exclusiveMinimum: 0,
		kind: "number",
		maximum: 10,
	},
	object: k.decoder.object({
		age: k.decoder.int(),
		name: k.decoder.optional(k.decoder.string()),
	}),
	objectNullable: k.decoder.object({
		age: k.decoder.int(),
		name: k.decoder.nullable(k.decoder.string()),
	}),
	oneOrMore: k.decoder.oneOrMore(k.decoder.string()),
	optional: k.decoder.optional(k.decoder.string()),
	optionalUnion: k.decoder.optional(
		k.decoder.union(k.decoder.string(), k.decoder.int()),
	),
	record: k.decoder.record(k.decoder.string(), k.decoder.int()),
	string: k.decoder.string(),
	stringFormat: replaceSchema(k.decoder.string(), {
		format: "date-time",
		kind: "string",
		minLength: 1,
	}),
	tuple: k.decoder.tuple(k.decoder.string(), k.decoder.int()),
	tupleEmpty: { elements: [], kind: "tuple" },
	tupleSingle: k.decoder.tuple(k.decoder.string()),
	union: k.decoder.union(k.decoder.string(), k.decoder.int()),
	unknown: k.decoder.value(),
};

const validateTargetSchema = (target: SupportedTarget, schema: JsonSchema) =>
	validate(META_SCHEMA_URI[target], schema as SchemaObject, BASIC);

describe.each(SUPPORTED_TARGETS)("target %s meta-schema", (target) => {
	test.each(Object.entries(fixtures))("%s is valid", async (name, decoder) => {
		const schema = toJsonSchema(decoder, { target });
		const output = await validateTargetSchema(target, schema);

		expect(
			output.valid,
			`${name}: ${JSON.stringify(
				{
					errors: output.valid ? undefined : output.errors,
					schema,
				},
				null,
				2,
			)}`,
		).toBe(true);
	});

	test("toStandardJsonSchema input matches the target spec", async () => {
		const schema = toStandardJsonSchema(k.decoder.string());
		const json = schema["~standard"].jsonSchema.input({ target });
		const output = await validateTargetSchema(target, json);

		expect(output.valid, JSON.stringify(json, null, 2)).toBe(true);
	});
});

describe("meta-schema harness", () => {
	test("rejects OpenAPI Schema Objects that use const", async () => {
		const output = await validateTargetSchema("openapi-3.0", {
			const: "foo",
		});

		expect(output.valid).toBe(false);
	});

	test("rejects OpenAPI Schema Objects that use tuple-style items arrays", async () => {
		const output = await validateTargetSchema("openapi-3.0", {
			additionalItems: false,
			items: [{ type: "string" }, { type: "integer" }],
			type: "array",
		});

		expect(output.valid).toBe(false);
	});

	test("rejects draft-2020-12 schemas that use tuple-style items arrays", async () => {
		const output = await validateTargetSchema("draft-2020-12", {
			$schema: "https://json-schema.org/draft/2020-12/schema",
			items: [{ type: "string" }, { type: "integer" }],
			type: "array",
		});

		expect(output.valid).toBe(false);
	});
});
