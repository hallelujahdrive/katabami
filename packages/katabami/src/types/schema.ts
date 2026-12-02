import type { Primitive } from "./primitive";

/**
 * A codec that accepts arrays.
 */
export type ArrayCodecSchema = {
	readonly element: CodecSchema;
	readonly kind: "array";
	readonly maxItems?: number;
	readonly minItems?: number;
	readonly uniqueItems?: boolean;
};

/**
 * A codec that accepts booleans.
 */
export type BooleanCodecSchema = {
	readonly kind: "boolean";
};

/**
 * Minimal schema describing values on one side of a codec.
 * A codec keeps an input schema and an output schema. For most codecs they match.
 * Intended for plugins (e.g. JSON Schema generation).
 * Optional constraint fields (`format`, `minimum`, …) are value restrictions.
 */
export type CodecSchema =
	| ArrayCodecSchema
	| BooleanCodecSchema
	| FieldCodecSchema
	| IndexCodecSchema
	| IntegerCodecSchema
	| LiteralCodecSchema
	| MapCodecSchema
	| NeverCodecSchema
	| NullableCodecSchema
	| NumberCodecSchema
	| ObjectCodecSchema
	| OptionalCodecSchema
	| RecordCodecSchema
	| StringCodecSchema
	| TupleCodecSchema
	| UnionCodecSchema
	| UnknownCodecSchema;

/**
 * Replaces a codec's input schema, output schema, or both.
 * Omit a side to keep the codec's current schema for that side.
 */
export type CodecSchemaOverride =
	| {
			readonly input: CodecSchema;
			readonly output?: CodecSchema;
	  }
	| {
			readonly input?: CodecSchema;
			readonly output: CodecSchema;
	  };

/**
 * A codec that extracts a field from an object.
 */
export type FieldCodecSchema = {
	readonly key: string;
	readonly kind: "field";
	readonly schema: CodecSchema;
};

/**
 * A codec that extracts an index from an array.
 */
export type IndexCodecSchema = {
	readonly index: number;
	readonly kind: "index";
	readonly schema: CodecSchema;
};

/**
 * A codec that accepts integers.
 */
export type IntegerCodecSchema = {
	readonly exclusiveMaximum?: number;
	readonly exclusiveMinimum?: number;
	readonly kind: "integer";
	readonly maximum?: number;
	readonly minimum?: number;
	readonly multipleOf?: number;
};

/**
 * A codec that accepts a single literal value.
 */
export type LiteralCodecSchema = {
	readonly kind: "literal";
	readonly value: Primitive;
};

/**
 * A codec composed from multiple codecs via map.
 */
export type MapCodecSchema = {
	readonly kind: "map";
	readonly schemas: readonly CodecSchema[];
};

/**
 * A codec that accepts no value.
 */
export type NeverCodecSchema = {
	readonly kind: "never";
};

/**
 * A codec that accepts the inner schema or null.
 */
export type NullableCodecSchema = {
	readonly kind: "nullable";
	readonly schema: CodecSchema;
};

/**
 * A codec that accepts numbers.
 */
export type NumberCodecSchema = {
	readonly exclusiveMaximum?: number;
	readonly exclusiveMinimum?: number;
	readonly kind: "number";
	readonly maximum?: number;
	readonly minimum?: number;
	readonly multipleOf?: number;
};

/**
 * A codec that accepts objects with the given property codecs.
 */
export type ObjectCodecSchema = {
	readonly kind: "object";
	readonly properties: Readonly<Record<string, CodecSchema>>;
};

/**
 * A codec that accepts the inner schema or null/undefined.
 */
export type OptionalCodecSchema = {
	readonly kind: "optional";
	readonly schema: CodecSchema;
};

/**
 * A codec that accepts records with keys and values of the given schemas.
 */
export type RecordCodecSchema = {
	readonly key: CodecSchema;
	readonly kind: "record";
	readonly value: CodecSchema;
};

/**
 * A codec that accepts strings.
 */
export type StringCodecSchema = {
	readonly format?: string;
	readonly kind: "string";
	readonly maxLength?: number;
	readonly minLength?: number;
	readonly pattern?: string;
};

/**
 * A codec that accepts fixed-length arrays.
 */
export type TupleCodecSchema = {
	readonly elements: readonly CodecSchema[];
	readonly kind: "tuple";
};

/**
 * A codec that accepts any of the given variants.
 */
export type UnionCodecSchema = {
	readonly kind: "union";
	readonly variants: readonly CodecSchema[];
};

/**
 * A codec that accepts any value.
 */
export type UnknownCodecSchema = {
	readonly kind: "unknown";
};
