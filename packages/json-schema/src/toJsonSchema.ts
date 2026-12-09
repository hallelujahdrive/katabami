import type { CodecSchema, Decoder, Encoder, Issue, Issues } from "katabami";
import { convertSchema } from "./convert";
import {
	type JsonSchema,
	SUPPORTED_TARGETS,
	type SupportedTarget,
	type ToJsonSchemaOptions,
} from "./types/jsonSchema";
import type { StandardJSONSchemaV1 } from "./types/standardJsonSchema";

type AnyDecoder = Decoder<unknown, unknown, Issue | Issues, boolean>;

/**
 * Every encoder. `any` matches concrete input and output type parameters.
 */
type AnyEncoder = Encoder<any, any, any, any>;

const isCodecSchema = (value: unknown): value is CodecSchema =>
	typeof value === "object" &&
	value !== null &&
	"kind" in value &&
	typeof (value as { kind: unknown }).kind === "string";

const isSchemaCodec = (value: unknown): value is AnyDecoder | AnyEncoder =>
	typeof value === "object" &&
	value !== null &&
	"getInputSchema" in value &&
	typeof (value as { getInputSchema: unknown }).getInputSchema === "function" &&
	"getOutputSchema" in value &&
	typeof (value as { getOutputSchema: unknown }).getOutputSchema === "function";

const resolveSchema = (
	input: AnyDecoder | AnyEncoder | CodecSchema,
	io: "input" | "output",
): CodecSchema => {
	if (isCodecSchema(input) && !isSchemaCodec(input)) {
		return input;
	}

	if (!isSchemaCodec(input)) {
		throw new TypeError("Expected a Katabami Decoder, Encoder, or CodecSchema");
	}

	const schema =
		io === "output" ? input.getOutputSchema() : input.getInputSchema();

	if (schema instanceof Promise) {
		throw new Error(
			"Async CodecSchema is not supported by toJsonSchema; resolve getInputSchema() first",
		);
	}

	return schema;
};

const assertSupportedTarget = (
	target: StandardJSONSchemaV1.Target,
): SupportedTarget => {
	if ((SUPPORTED_TARGETS as readonly string[]).includes(target)) {
		return target as SupportedTarget;
	}

	throw new Error(`Unsupported target: ${target}`);
};

const withSchemaUri = (
	schema: JsonSchema,
	target: SupportedTarget,
): JsonSchema => {
	if (target === "draft-2020-12") {
		return {
			$schema: "https://json-schema.org/draft/2020-12/schema",
			...schema,
		};
	}

	if (target === "draft-07") {
		return {
			$schema: "http://json-schema.org/draft-07/schema#",
			...schema,
		};
	}

	return schema;
};

/**
 * Converts a Katabami decoder, encoder, or {@link CodecSchema} to JSON Schema.
 *
 * @param {AnyDecoder | AnyEncoder | CodecSchema} input - A decoder, an encoder, or its accepted-value schema.
 * @param {StandardJSONSchemaV1.Options | ToJsonSchemaOptions} options - Conversion options. Defaults to `draft-2020-12` and the input schema.
 * @returns {JsonSchema} The JSON Schema.
 */
export function toJsonSchema(
	input: AnyDecoder | AnyEncoder | CodecSchema,
	options: StandardJSONSchemaV1.Options | ToJsonSchemaOptions = {},
): JsonSchema {
	const target = assertSupportedTarget(options.target ?? "draft-2020-12");
	const io = "io" in options ? (options.io ?? "input") : "input";
	const schema = resolveSchema(input, io);

	return withSchemaUri(convertSchema(schema, target), target);
}
