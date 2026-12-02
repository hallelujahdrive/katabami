import type { CodecErrorInterface } from "../types/decoder";
import type { Issues } from "../types/issue";

export class CodecError<T extends Issues>
	extends Error
	implements CodecErrorInterface<T>
{
	constructor(
		message: string,
		public readonly issues: T,
	) {
		super(message);

		this.name = "CodecError";
	}
}

/**
 * Thrown when reading an output schema that `map` or `andThen` made inaccessible.
 */
export class OutputSchemaAccessError extends Error {
	constructor() {
		super(
			"Cannot read the output schema after map or andThen. Use replaceSchema to set an output schema.",
		);

		this.name = "OutputSchemaAccessError";
	}
}
