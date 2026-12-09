import { describe, expect, test } from "vitest";
import {
	OutputSchemaAccessError,
	decoder,
	encoder,
	getIssueMessage,
} from "../src";

describe("encoder", () => {
	test("string encodes a string and rejects other types", () => {
		const encoded = encoder.string();

		expect(encoded.encodeValue("Ada")).toEqual({ ok: true, value: "Ada" });
		expect(encoded.encodeValue(1 as never).ok).toBe(false);
		expect(encoded.encodeString("Ada")).toEqual({ ok: true, value: '"Ada"' });
	});

	test("encodeString reports failedToEncode when serialization fails", () => {
		const missing = encoder.succeed(undefined).encodeString(null);
		const circular: { self?: unknown } = {};
		circular.self = circular;
		const thrown = encoder.succeed(circular).encodeString(null);

		expect(missing.ok).toBe(false);
		expect(thrown.ok).toBe(false);
		if (missing.ok || thrown.ok) return;

		expect(getIssueMessage(missing.issues)?.message).toBe(
			"issue.failedToEncode",
		);
		expect(getIssueMessage(missing.issues)?.format()).toBe("Failed to encode.");
		expect(getIssueMessage(thrown.issues)?.format()).toBe("Failed to encode.");
	});

	test("object rebuilds fields and drops undefined", () => {
		const user = encoder.object({
			age: encoder.int(),
			name: encoder.string(),
			nickname: encoder.optional(encoder.string()),
		});

		expect(user.encodeValue({ age: 20, name: "Ada" })).toEqual({
			ok: true,
			value: { age: 20, name: "Ada" },
		});
		expect(user.encodeString({ age: 20, name: "Ada", nickname: null })).toEqual(
			{
				ok: true,
				value: '{"age":20,"name":"Ada"}',
			},
		);
		expect(user.encodeValue({ age: 20.5, name: "Ada" }).ok).toBe(false);
	});

	test("unknown input is checked by the output encoders", () => {
		const user = encoder.object<unknown, { name: string }>({
			name: encoder.string(),
		});
		const first = encoder.index<unknown, string>(0, encoder.string());

		expect(user.encodeValue({ name: "Ada" })).toEqual({
			ok: true,
			value: { name: "Ada" },
		});
		expect(user.encodeValue({ name: 1 }).ok).toBe(false);
		expect(user.encodeValue("Ada").ok).toBe(false);
		expect(first.encodeValue(["Ada"])).toEqual({ ok: true, value: "Ada" });
		expect(first.encodeValue([1]).ok).toBe(false);
		expect(first.encodeValue("Ada").ok).toBe(false);
	});

	test("index and field can omit the inner encoder", () => {
		const pair = encoder.index<[string, number]>()(0);
		const name = encoder.field<{ name: string }>()("name");
		const nested = encoder.at<{ person: { name: string } }>()([
			"person",
			"name",
		]);

		expect(pair.encodeValue(["Ada", 20])).toEqual({ ok: true, value: "Ada" });
		expect(name.encodeValue({ name: "Ada" })).toEqual({
			ok: true,
			value: "Ada",
		});
		expect(nested.encodeValue({ person: { name: "Ada" } })).toEqual({
			ok: true,
			value: "Ada",
		});
		expect(pair.encodeValue({} as never).ok).toBe(false);
		expect(name.encodeValue([] as never).ok).toBe(false);
	});

	test("index and field validate when an inner encoder is given", () => {
		const first = encoder.index<[string, number]>()(0, encoder.string());
		const age = encoder.field<{ age: number }>()("age", encoder.int());

		expect(first.encodeValue(["Ada", 20])).toEqual({ ok: true, value: "Ada" });
		expect(first.encodeValue([1, 20] as never).ok).toBe(false);
		expect(age.encodeValue({ age: 20 })).toEqual({ ok: true, value: 20 });
		expect(age.encodeValue({ age: 20.5 }).ok).toBe(false);
	});

	test("field, index, and at follow a declared input and output", () => {
		const age = encoder.field<{ age: number; name: string }, string>(
			"age",
			encoder.int().map((value) => value.toString()),
		);
		const first = encoder.index<[string, number], string>(0, encoder.string());
		const nested = encoder.at<{ person: { name: string } }, string>(
			["person", "name"],
			encoder.string(),
		);

		expect(age.encodeValue({ age: 20, name: "Ada" })).toEqual({
			ok: true,
			value: "20",
		});
		expect(first.encodeValue(["Ada", 20])).toEqual({ ok: true, value: "Ada" });
		expect(nested.encodeValue({ person: { name: "Ada" } })).toEqual({
			ok: true,
			value: "Ada",
		});
	});

	test("object maps a field when the input type is fixed", () => {
		const user = encoder.object<
			{ age: number; name: string },
			{ age: string; name: string }
		>({
			age: encoder.value<number>().map((value) => value.toString()),
			name: encoder.value<string>(),
		});

		expect(user.encodeValue({ age: 20, name: "x" })).toEqual({
			ok: true,
			value: { age: "20", name: "x" },
		});
	});

	test("map transforms the encoded value", () => {
		const upper = encoder.string().map((value) => value.toUpperCase());

		expect(upper.encodeValue("ada")).toEqual({ ok: true, value: "ADA" });
		expect(upper.encodeString("ada")).toEqual({ ok: true, value: '"ADA"' });
		expect(upper.getInputSchema()).toEqual({ kind: "string" });
		expect(() => upper.getOutputSchema()).toThrow(OutputSchemaAccessError);
	});

	test("field output schema is the inner schema", () => {
		const checked = encoder.field<{ name: string }>()("name", encoder.string());
		const raw = encoder.field<{ name: string }>()("name");

		expect(checked.getInputSchema()).toEqual({
			key: "name",
			kind: "field",
			schema: { kind: "string" },
		});
		expect(checked.getOutputSchema()).toEqual({ kind: "string" });
		expect(raw.getInputSchema()).toEqual({
			key: "name",
			kind: "field",
			schema: { kind: "unknown" },
		});
		expect(raw.getOutputSchema()).toEqual({ kind: "unknown" });
	});

	test("implements Standard Schema", async () => {
		const name = encoder.string();
		const length = encoder.string().map((value) => value.length);
		const asyncLength = encoder
			.string()
			.map(async (value) => value?.length ?? 0);

		expect(name["~standard"].vendor).toBe("katabami");
		expect(name["~standard"].version).toBe(1);
		expect(name["~standard"].validate("Ada")).toEqual({ value: "Ada" });
		expect(name["~standard"].validate(1)).toMatchObject({
			issues: [
				expect.objectContaining({
					message: "Expected string, but received number.",
				}),
			],
		});
		expect(length["~standard"].validate("Ada")).toEqual({ value: 3 });
		await expect(asyncLength["~standard"].validate("Ada")).resolves.toEqual({
			value: 3,
		});
	});

	test("from checks the decoder input", async () => {
		const name = encoder.from(decoder.string());
		const lazyName = encoder.from(decoder.lazy(async () => decoder.string()));

		expect(name.encodeValue("Ada")).toEqual({ ok: true, value: "Ada" });
		expect(name.encodeValue(1 as unknown as string).ok).toBe(false);
		expect(name.encodeString("Ada")).toEqual({ ok: true, value: '"Ada"' });
		expect(name.getInputSchema()).toEqual({ kind: "string" });
		expect(name.getOutputSchema()).toEqual({ kind: "string" });
		await expect(lazyName.encodeValue("Ada")).resolves.toEqual({
			ok: true,
			value: "Ada",
		});
	});
});
