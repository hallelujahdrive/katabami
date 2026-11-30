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
