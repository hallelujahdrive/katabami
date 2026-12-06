import type { Decoder, Issue, Issues, StandardSchemaV1 } from "katabami";
import { toJsonSchema } from "./toJsonSchema";
import type { StandardJSONSchemaV1 } from "./types/standardJsonSchema";

/**
 * An object that implements both Standard Schema and Standard JSON Schema.
 */
export type StandardJsonSchema<
	Input = unknown,
	Output = Input,
> = StandardJSONSchemaV1<Input, Output> & StandardSchemaV1<Input, Output>;

/**
 * Wraps a Katabami decoder as a {@link StandardJSONSchemaV1}-compliant object.
 *
 * The returned value also preserves the decoder's Standard Schema `validate`.
 * Input and output types follow the decoder, so `map` and `andThen` keep the
 * input type and replace the output type.
 *
 * @param {Decoder<unknown, unknown, Issue | Issues, boolean>} decoder - The decoder to wrap.
 * @returns {StandardJsonSchema} The Standard JSON Schema object.
 */
export function toStandardJsonSchema<
	D extends Decoder<unknown, unknown, Issue | Issues, boolean>,
>(
	decoder: D,
): StandardJsonSchema<
	StandardSchemaV1.InferInput<D>,
	StandardSchemaV1.InferOutput<D>
> {
	return {
		"~standard": {
			...decoder["~standard"],
			jsonSchema: {
				input(options) {
					return toJsonSchema(decoder, options);
				},
				output(options) {
					return toJsonSchema(decoder, { ...options, io: "output" });
				},
			},
		},
	};
}
