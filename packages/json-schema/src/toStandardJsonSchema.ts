import type {
	CodecIssue,
	Decoder,
	Encoder,
	Issue,
	Issues,
	Resolved,
	StandardSchemaV1,
} from "katabami";
import { toJsonSchema } from "./toJsonSchema";
import type { StandardJSONSchemaV1 } from "./types/standardJsonSchema";

/**
 * An object that implements both Standard Schema and Standard JSON Schema.
 */
export type StandardJsonSchema<
	Input = unknown,
	Output = Input,
> = StandardJSONSchemaV1<Input, Output> & StandardSchemaV1<Input, Output>;

type AnyDecoder = Decoder<unknown, unknown, Issue | Issues, boolean>;

/**
 * Every encoder. `any` matches concrete input and output type parameters.
 */
type AnyEncoder = Encoder<any, any, any, any>;

const standardProps = (
	codec: AnyDecoder | AnyEncoder,
): StandardSchemaV1.Props<unknown, unknown> => {
	if ("~standard" in codec) {
		return codec["~standard"];
	}

	return {
		validate: () => ({
			issues: [
				{
					message: "Standard Schema validate is unavailable for this encoder",
				},
			],
		}),
		vendor: "katabami",
		version: 1,
	};
};

/**
 * Wraps a Katabami decoder or encoder as a {@link StandardJSONSchemaV1}-compliant object.
 *
 * The returned value also preserves the codec's Standard Schema `validate`.
 * Input and output types follow the codec, so `map` and `andThen` keep the
 * input type and replace the output type.
 *
 * @param {AnyDecoder} decoder - The decoder to wrap.
 * @returns {StandardJsonSchema} The Standard JSON Schema object.
 */
export function toStandardJsonSchema<D extends AnyDecoder>(
	decoder: D,
): StandardJsonSchema<
	StandardSchemaV1.InferInput<D>,
	StandardSchemaV1.InferOutput<D>
>;
/**
 * @param {Encoder<In, Out, I, SchemaAsync>} encoder - The encoder to wrap.
 * @returns {StandardJsonSchema<In, Resolved<Out>>} The Standard JSON Schema object.
 */
export function toStandardJsonSchema<
	In,
	Out,
	I extends CodecIssue,
	SchemaAsync extends boolean,
>(
	encoder: Encoder<In, Out, I, SchemaAsync>,
): StandardJsonSchema<In, Resolved<Out>>;
export function toStandardJsonSchema(
	codec: AnyDecoder | AnyEncoder,
): StandardJsonSchema {
	return {
		"~standard": {
			...standardProps(codec),
			jsonSchema: {
				input(options) {
					return toJsonSchema(codec, options);
				},
				output(options) {
					return toJsonSchema(codec, { ...options, io: "output" });
				},
			},
		},
	};
}
