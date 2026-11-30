import i18next from "i18next";
import * as k from "katabami";
import {
	createIssues,
	flattenIssues,
	getIssueMessage,
	unflattenIssues,
} from "katabami";
import { describe, expect, test } from "vitest";
import { createFormatter } from "../src";

describe("translate", () => {
	const formatter = createFormatter(i18next.t, { lng: "ja" });

	describe("array decoder", () => {
		const decoder = k.decoder.array(k.decoder.string());

		test("unexpected type", () => {
			const result = decoder.decodeValue(1);

			expect(getIssueMessage(result.issues)?.format(formatter)).toStrictEqual(
				"配列が期待されましたが、数値でした。",
			);
		});

		test("unexpected value", () => {
			const result = decoder.decodeValue([1]);

			expect(
				getIssueMessage(result.issues?.[0])?.format(formatter),
			).toStrictEqual("文字列が期待されましたが、数値でした。");
		});
	});

	describe("boolean decoder", () => {
		const decoder = k.decoder.boolean();

		test("unexpected type", () => {
			const result = decoder.decodeValue("foo");

			expect(getIssueMessage(result.issues)?.format(formatter)).toStrictEqual(
				"真偽値が期待されましたが、文字列でした。",
			);
		});
	});

	describe("failed decoder", () => {
		test("default message", () => {
			const decoder = k.decoder.failed();

			const result = decoder.decodeValue("foo");

			expect(getIssueMessage(result.issues)?.format(formatter)).toStrictEqual(
				"デコードに失敗しました。",
			);
		});

		test("custom message", () => {
			const decoder = k.decoder.failed("custom:issue.failedToDecode");

			const result = decoder.decodeValue("foo");

			expect(getIssueMessage(result.issues)?.format(formatter)).toStrictEqual(
				"カスタム:デコードに失敗しました。",
			);
		});
	});

	describe("field decoder", () => {
		const decoder = k.decoder.field("foo", k.decoder.string());

		test("unexpected type", () => {
			const result = decoder.decodeValue(1);

			expect(result).toStrictEqual({
				issues: expect.anything(),
				ok: false,
			});

			expect(getIssueMessage(result.issues)?.format(formatter)).toStrictEqual(
				"オブジェクトが期待されましたが、数値でした。",
			);
		});

		test("missing field", () => {
			const result = decoder.decodeValue({});

			expect(result).toStrictEqual({
				issues: expect.anything(),
				ok: false,
			});

			expect(getIssueMessage(result.issues)?.format(formatter)).toStrictEqual(
				'オブジェクトプロパティ"foo"のバリデーションに失敗しました。',
			);
		});

		describe("optional field", () => {
			const decoder = k.decoder.field(
				"foo",
				k.decoder.optional(k.decoder.string()),
			);

			test("missing field", () => {
				const result = decoder.decodeValue({});

				expect(result).toStrictEqual({
					ok: true,
					value: undefined,
				});
			});
		});
	});

	describe("index decoder", () => {
		const decoder = k.decoder.index(0, k.decoder.string());

		test("unexpected type", () => {
			const result = decoder.decodeValue(1);

			expect(result).toStrictEqual({
				issues: expect.anything(),
				ok: false,
			});

			expect(getIssueMessage(result.issues)?.format(formatter)).toStrictEqual(
				"配列が期待されましたが、数値でした。",
			);
		});

		test("out of bounds", () => {
			const result = decoder.decodeValue([]);

			expect(result).toStrictEqual({
				issues: expect.anything(),
				ok: false,
			});

			expect(getIssueMessage(result.issues)?.format(formatter)).toStrictEqual(
				'配列のインデックス"0"のバリデーションに失敗しました。',
			);

			expect(
				getIssueMessage(result.issues?.[0])?.format(formatter),
			).toStrictEqual("文字列が期待されましたが、undefinedでした。");
		});

		test("unexpected value", () => {
			const result = decoder.decodeValue([1]);

			expect(result).toStrictEqual({
				issues: expect.anything(),
				ok: false,
			});

			expect(getIssueMessage(result.issues)?.format(formatter)).toStrictEqual(
				'配列のインデックス"0"のバリデーションに失敗しました。',
			);

			expect(
				getIssueMessage(result.issues?.[0])?.format(formatter),
			).toStrictEqual("文字列が期待されましたが、数値でした。");
		});
	});

	describe("integer decoder", () => {
		const decoder = k.decoder.int();

		test("unexpected type", () => {
			const result = decoder.decodeValue("foo");

			expect(result).toStrictEqual({
				issues: expect.anything(),
				ok: false,
			});

			expect(getIssueMessage(result.issues)?.format(formatter)).toStrictEqual(
				"数値が期待されましたが、文字列でした。",
			);
		});

		test("value is not an integer", () => {
			const result = decoder.decodeValue(1.5);

			expect(result).toStrictEqual({
				issues: expect.anything(),
				ok: false,
			});

			expect(getIssueMessage(result.issues)?.format(formatter)).toStrictEqual(
				"整数が期待されましたが、浮動小数点数でした。",
			);
		});
	});

	describe("literal decoder", () => {
		const decoder = k.decoder.literal("foo");

		test("unexpected type", () => {
			const result = decoder.decodeValue(1);

			expect(getIssueMessage(result.issues)?.format(formatter)).toStrictEqual(
				"文字列が期待されましたが、数値でした。",
			);
		});

		test("null literal", () => {
			const result = k.decoder.literal(null).decodeValue("foo");

			expect(getIssueMessage(result.issues)?.format(formatter)).toStrictEqual(
				"nullが期待されましたが、文字列でした。",
			);
		});
	});

	describe("map decoder", () => {
		const decoder = k.decoder.map(
			(foo, bar) => ({ bar, foo }),
			k.decoder.field("foo", k.decoder.string()),
			k.decoder.field("bar", k.decoder.string()),
		);

		test("unexpected type", () => {
			const result = decoder.decodeValue(1);

			expect(result).toStrictEqual({
				issues: expect.anything(),
				ok: false,
			});

			expect(getIssueMessage(result.issues)?.format(formatter)).toStrictEqual(
				"オブジェクトが期待されましたが、数値でした。",
			);
		});

		test("missing field", () => {
			const result = decoder.decodeValue({});

			expect(result).toStrictEqual({
				issues: expect.anything(),
				ok: false,
			});

			expect(getIssueMessage(result.issues)?.format(formatter)).toStrictEqual(
				'オブジェクトプロパティ"foo"のバリデーションに失敗しました。',
			);
		});
	});

	describe("number decoder", () => {
		const decoder = k.decoder.number();

		test("unexpected type", () => {
			const result = decoder.decodeValue("foo");

			expect(result).toStrictEqual({
				issues: expect.anything(),
				ok: false,
			});

			expect(getIssueMessage(result.issues)?.format(formatter)).toStrictEqual(
				"数値が期待されましたが、文字列でした。",
			);
		});
	});

	describe("object decoder", () => {
		const decoder = k.decoder.object({
			foo: k.decoder.string(),
		});

		test("unexpected type", () => {
			const result = decoder.decodeValue(1);

			expect(result).toStrictEqual({
				issues: expect.anything(),
				ok: false,
			});

			expect(getIssueMessage(result.issues)?.format(formatter)).toStrictEqual(
				"オブジェクトが期待されましたが、数値でした。",
			);
		});

		test("invalid object", () => {
			const result = decoder.decodeValue({ foo: 1 });

			expect(result).toStrictEqual({
				issues: expect.anything(),
				ok: false,
			});

			expect(getIssueMessage(result.issues)?.format(formatter)).toStrictEqual(
				"1つ以上のオブジェクトプロパティのバリデーションに失敗しました。",
			);

			expect(
				getIssueMessage(result.issues?.foo)?.format(formatter),
			).toStrictEqual("文字列が期待されましたが、数値でした。");
		});
	});

	describe("oneOrMore decoder", () => {
		const decoder = k.decoder.oneOrMore(k.decoder.string());

		test("empty array", () => {
			const result = decoder.decodeValue([]);

			expect(getIssueMessage(result.issues)?.format(formatter)).toStrictEqual(
				"配列の長さは1が期待されましたが、0でした。",
			);
		});
	});

	describe("record decoder", () => {
		const decoder = k.decoder.record(k.decoder.string(), k.decoder.string());

		test("unexpected type", () => {
			const result = decoder.decodeValue(1);

			expect(result).toStrictEqual({
				issues: expect.anything(),
				ok: false,
			});

			expect(getIssueMessage(result.issues)?.format(formatter)).toStrictEqual(
				"オブジェクトが期待されましたが、数値でした。",
			);
		});

		test("invalid record", () => {
			const result = decoder.decodeValue({ foo: 1 });

			expect(result).toStrictEqual({
				issues: expect.anything(),
				ok: false,
			});

			expect(getIssueMessage(result.issues)?.format(formatter)).toStrictEqual(
				"1つ以上のレコードプロパティのバリデーションに失敗しました。",
			);

			expect(
				getIssueMessage(result.issues?.foo)?.format(formatter),
			).toStrictEqual("文字列が期待されましたが、数値でした。");
		});

		test("invalid record key", () => {
			const keyed = k.decoder.record(
				k.decoder.union(k.decoder.literal("a"), k.decoder.literal("b")),
				k.decoder.int(),
			);
			const result = keyed.decodeValue({ c: 1 });

			expect(result).toStrictEqual({
				issues: expect.anything(),
				ok: false,
			});

			expect(getIssueMessage(result.issues)?.format(formatter)).toStrictEqual(
				'レコードキー"c"のバリデーションに失敗しました。',
			);
		});
	});

	describe("string decoder", () => {
		const decoder = k.decoder.string();

		test("unexpected type", () => {
			const result = decoder.decodeValue(1);

			expect(result).toStrictEqual({
				issues: expect.anything(),
				ok: false,
			});

			expect(getIssueMessage(result.issues)?.format(formatter)).toStrictEqual(
				"文字列が期待されましたが、数値でした。",
			);
		});
	});

	describe("tuple decoder", () => {
		const decoder = k.decoder.tuple(k.decoder.string(), k.decoder.int());

		test("unexpected type", () => {
			const result = decoder.decodeValue(1);

			expect(result).toStrictEqual({
				issues: expect.anything(),
				ok: false,
			});

			expect(getIssueMessage(result.issues)?.format(formatter)).toStrictEqual(
				"配列が期待されましたが、数値でした。",
			);
		});

		test("invalid array length", () => {
			const result = decoder.decodeValue([1]);

			expect(result).toStrictEqual({
				issues: expect.anything(),
				ok: false,
			});

			expect(getIssueMessage(result.issues)?.format(formatter)).toStrictEqual(
				"配列の長さは2が期待されましたが、1でした。",
			);
		});

		test("unexpected element type", () => {
			const result = decoder.decodeValue([undefined, 1]);

			expect(result).toStrictEqual({
				issues: expect.anything(),
				ok: false,
			});

			expect(getIssueMessage(result.issues)?.format(formatter)).toStrictEqual(
				"1つ以上の配列要素のバリデーションに失敗しました。",
			);

			expect(
				getIssueMessage(result.issues?.[0])?.format(formatter),
			).toStrictEqual("文字列が期待されましたが、undefinedでした。");

			expect(
				getIssueMessage(result.issues?.[1])?.format(formatter),
			).toStrictEqual(undefined);
		});
	});

	describe("union decoder", () => {
		const decoder = k.decoder.union(k.decoder.string(), k.decoder.int());

		test("unexpected type", () => {
			const result = decoder.decodeValue(true);

			expect(result).toStrictEqual({
				issues: expect.anything(),
				ok: false,
			});

			expect(getIssueMessage(result.issues)?.format(formatter)).toStrictEqual(
				"ユニオンのメンバーのいずれにも一致しませんでした。",
			);

			expect(
				getIssueMessage(result.issues?.[0])?.format(formatter),
			).toStrictEqual("文字列が期待されましたが、真偽値でした。");

			expect(
				getIssueMessage(result.issues?.[1])?.format(formatter),
			).toStrictEqual("数値が期待されましたが、真偽値でした。");
		});

		describe("nested union", () => {
			const decoder = k.decoder.union(
				k.decoder.literal("foo"),
				k.decoder.union(k.decoder.literal("bar"), k.decoder.literal("baz")),
			);

			test("unexpected type", () => {
				const result = decoder.decodeValue(1);

				expect(result).toStrictEqual({
					issues: expect.anything(),
					ok: false,
				});

				expect(getIssueMessage(result.issues)?.format(formatter)).toStrictEqual(
					"ユニオンのメンバーのいずれにも一致しませんでした。",
				);

				expect(
					getIssueMessage(result.issues?.[0])?.format(formatter),
				).toStrictEqual("文字列が期待されましたが、数値でした。");

				expect(
					getIssueMessage(result.issues?.[1])?.format(formatter),
				).toStrictEqual("文字列が期待されましたが、数値でした。");

				expect(
					getIssueMessage(result.issues?.[2])?.format(formatter),
				).toStrictEqual("文字列が期待されましたが、数値でした。");
			});
		});
	});

	describe("Decoder methods", () => {
		test("andThen", () => {
			const decoder = k.decoder
				.string()
				.andThen(() => k.decoder.literal("foo"));

			const result = decoder.decodeValue("bar");

			expect(result).toStrictEqual({
				issues: expect.anything(),
				ok: false,
			});

			expect(getIssueMessage(result.issues)?.format(formatter)).toStrictEqual(
				'"foo"が期待されましたが、"bar"でした。',
			);
		});

		test("catch", () => {
			const decoder = k.decoder.string().catch(() => {
				return {
					issues: createIssues("custom", "Custom issue"),
					ok: false,
				};
			});

			const result = decoder.decodeValue(1);

			expect(result).toStrictEqual({
				issues: expect.anything(),
				ok: false,
			});

			expect(getIssueMessage(result.issues)?.format(formatter)).toStrictEqual(
				"Custom issue",
			);
		});

		test("map", () => {
			const decoder = k.decoder.string().map((value) => value.toUpperCase());

			const result = decoder.decodeValue(1);

			expect(result).toStrictEqual({
				issues: expect.anything(),
				ok: false,
			});

			expect(getIssueMessage(result.issues)?.format(formatter)).toStrictEqual(
				"文字列が期待されましたが、数値でした。",
			);
		});
	});

	describe("unflattenIssues", () => {
		test("round-trips object issues", () => {
			const decoder = k.decoder.object({
				foo: k.decoder.string(),
			});
			const result = decoder.decodeValue({ foo: 1 });

			expect(result.ok).toBe(false);
			if (result.ok) return;

			const restored = unflattenIssues(flattenIssues(result.issues, formatter));

			expect(getIssueMessage(restored)?.format()).toStrictEqual(
				"1つ以上のオブジェクトプロパティのバリデーションに失敗しました。",
			);
			expect(getIssueMessage(restored.foo)?.format()).toStrictEqual(
				"文字列が期待されましたが、数値でした。",
			);
			expect(getIssueMessage(restored.foo)?.message).toStrictEqual(
				"文字列が期待されましたが、数値でした。",
			);
		});

		test("round-trips nested object issues", () => {
			const decoder = k.decoder.object({
				foo: k.decoder.object({
					bar: k.decoder.string(),
				}),
			});
			const result = decoder.decodeValue({ foo: { bar: 1 } });

			expect(result.ok).toBe(false);
			if (result.ok) return;

			const restored = unflattenIssues(flattenIssues(result.issues, formatter));

			expect(getIssueMessage(restored)?.format()).toStrictEqual(
				"1つ以上のオブジェクトプロパティのバリデーションに失敗しました。",
			);
			expect(getIssueMessage(restored.foo)?.format()).toStrictEqual(
				"1つ以上のオブジェクトプロパティのバリデーションに失敗しました。",
			);
			expect(getIssueMessage(restored.foo?.bar)?.format()).toStrictEqual(
				"文字列が期待されましたが、数値でした。",
			);
			expect(getIssueMessage(restored.foo?.bar)?.message).toStrictEqual(
				"文字列が期待されましたが、数値でした。",
			);
		});

		test("round-trips array issues", () => {
			const decoder = k.decoder.array(k.decoder.string());
			const result = decoder.decodeValue([1, true]);

			expect(result.ok).toBe(false);
			if (result.ok) return;

			const restored = unflattenIssues(flattenIssues(result.issues, formatter));

			expect(getIssueMessage(restored)?.format()).toStrictEqual(
				"1つ以上の配列要素のバリデーションに失敗しました。",
			);
			expect(getIssueMessage(restored[0])?.format()).toStrictEqual(
				"文字列が期待されましたが、数値でした。",
			);
			expect(getIssueMessage(restored[1])?.format()).toStrictEqual(
				"文字列が期待されましたが、真偽値でした。",
			);
		});

		test("round-trips union issues", () => {
			const decoder = k.decoder.union(k.decoder.string(), k.decoder.int());
			const result = decoder.decodeValue(true);

			expect(result.ok).toBe(false);
			if (result.ok) return;

			const restored = unflattenIssues(flattenIssues(result.issues, formatter));

			expect(restored).toBeInstanceOf(Array);

			expect(getIssueMessage(restored)?.format()).toStrictEqual(
				"ユニオンのメンバーのいずれにも一致しませんでした。",
			);
			expect(getIssueMessage(restored[0])?.format()).toStrictEqual(
				"文字列が期待されましたが、真偽値でした。",
			);
			expect(getIssueMessage(restored[1])?.format()).toStrictEqual(
				"数値が期待されましたが、真偽値でした。",
			);
		});

		test("round-trips primitive issues", () => {
			const decoder = k.decoder.string();
			const result = decoder.decodeValue(1);

			expect(result.ok).toBe(false);
			if (result.ok) return;

			const restored = unflattenIssues(flattenIssues(result.issues, formatter));

			expect(getIssueMessage(restored)?.format()).toStrictEqual(
				"文字列が期待されましたが、数値でした。",
			);
			expect(getIssueMessage(restored)?.message).toStrictEqual(
				"文字列が期待されましたが、数値でした。",
			);
		});

		test("accepts PathSegment objects", () => {
			const restored = unflattenIssues([
				{ message: "root failed", path: undefined },
				{ message: "nested failed", path: [{ key: "foo" }] },
			]);

			expect(getIssueMessage(restored)?.format()).toStrictEqual("root failed");
			expect(getIssueMessage(restored.foo)?.format()).toStrictEqual(
				"nested failed",
			);
		});
	});
});
