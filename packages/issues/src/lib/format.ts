import type { Formatter } from "../types/issue";

/**
 * Interpolates `{{key}}` and `{{key, quoteString}}` placeholders.
 * A message without placeholders is returned as written.
 * Katabami replaces this formatter with its message catalog on import.
 */
const interpolateFormatter: Formatter = (issue) => {
	const { message, vars } = issue;

	return message.replace(/{{(.*?)}}/g, (_, raw: string) => {
		const [key, format] = raw.split(",").map((part) => part.trim());
		if (key == null || key === "") return raw;

		const value = vars?.[key];
		if (value === undefined) return key;
		if (typeof value !== "string") return String(value);
		if (format === "quoteString") return `"${value}"`;

		return value;
	});
};

let currentFormatter: Formatter = interpolateFormatter;

/**
 * Formatter used when {@link Issue.format} is called without an argument.
 */
export function getDefaultFormatter(): Formatter {
	return currentFormatter;
}

/**
 * Replaces the formatter used by {@link Issue.format} when none is passed.
 * Katabami calls this so `issue.*` messages resolve through its catalog.
 * @param {Formatter} formatter - The formatter to use by default.
 */
export function setDefaultFormatter(formatter: Formatter): void {
	currentFormatter = formatter;
}
