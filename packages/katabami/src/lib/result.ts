import type {
	CodecWithIssues,
	DeserializedResult,
	Err,
	Ok,
	Result,
	SerializedResult,
} from "../types/decoder";
import type { FlattenedIssues, Formatter, Issues } from "../types/issue";
import type { StandardSchemaV1 } from "../types/standardSchema";
import { CodecError } from "./error";
import { flattenIssues, getIssueMessage, unflattenIssues } from "./issue";

type SerializedResultInput =
	| { issues: ReadonlyArray<StandardSchemaV1.Issue>; ok: false; value?: never }
	| { issues?: never; ok: true; value: unknown };

/**
 * Restores a {@link Result} from {@link serializeResult}.
 * {@link flattenIssues} brands the failure list, so typed issue paths come back
 * without a generic. After `JSON.parse`, pass the decoder or encoder:
 * `deserializeResult<typeof decoder>(parsed)`.
 *
 * @template {CodecWithIssues} D - Decoder or encoder used to restore typed issue paths.
 * @template S - The serialized result type.
 * @param {S} serialized - The serialized result.
 * @returns {DeserializedResult<S, D>} The restored result.
 */
export function deserializeResult<
	D extends CodecWithIssues = never,
	S extends SerializedResultInput = SerializedResultInput,
>(serialized: S): DeserializedResult<S, D> {
	if (serialized.ok) {
		return {
			ok: true,
			value: serialized.value,
		} as DeserializedResult<S, D>;
	}

	return {
		issues: unflattenIssues<D>(
			serialized.issues as ReadonlyArray<StandardSchemaV1.Issue>,
		),
		ok: false,
	} as DeserializedResult<S, D>;
}

/**
 * Converts a {@link Result} into a JSON-safe value.
 * Success is unchanged; failure issues are flattened like {@link flattenIssues}.
 *
 * @template T - The success value type.
 * @template {Issues} I - The issues type.
 * @param {Result<T, I>} result - The result.
 * @param {Formatter} [formatter] - The formatter to use when flattening issues.
 * @returns {SerializedResult<T, I>} The serializable result.
 */
export function serializeResult<T>(
	result: Ok<T>,
	formatter?: Formatter,
): { issues?: never; ok: true; value: T };
export function serializeResult<I extends Issues>(
	result: Err<I>,
	formatter?: Formatter,
): { issues: FlattenedIssues<I>; ok: false; value?: never };
export function serializeResult<T, I extends Issues>(
	result: Result<T, I>,
	formatter?: Formatter,
): SerializedResult<T, I>;
export function serializeResult<T, I extends Issues>(
	result: Result<T, I>,
	formatter?: Formatter,
): SerializedResult<T, I> {
	if (result.ok) {
		return { ok: true, value: result.value };
	}

	return {
		issues: flattenIssues(result.issues, formatter),
		ok: false,
	};
}

/**
 * Returns the success value, or throws {@link CodecError} when the result failed.
 *
 * @template T - The success value type.
 * @template {Issues} I - The issues type.
 * @param {Result<T, I>} result - The result.
 * @param {Formatter | string} [message] - A custom error message, or a formatter for the issue message. Defaults to `"Failed"`.
 * @returns {T} The success value.
 */
export function unwrapResult<T>(result: Ok<T>, message?: Formatter | string): T;
export function unwrapResult<I extends Issues>(
	result: Err<I>,
	message?: Formatter | string,
): never;
export function unwrapResult<T, I extends Issues>(
	result: Result<T, I>,
	message?: Formatter | string,
): T;
export function unwrapResult<T, I extends Issues>(
	result: Result<T, I>,
	message?: Formatter | string,
): T {
	if (result.ok) return result.value;

	throw new CodecError(
		codecErrorMessage(result.issues, message),
		result.issues,
	);
}

const codecErrorMessage = (
	issues: Issues,
	message?: Formatter | string,
): string => {
	if (typeof message === "string") return message;
	if (message === undefined) return "Failed";

	return getIssueMessage(issues)?.format(message) ?? "Failed";
};
