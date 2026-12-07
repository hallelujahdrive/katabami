import { describe, expectTypeOf, test } from "vitest";
import {
	type CodecIssue,
	type ArrayDecodeIssues,
	type Awaitable,
	createIssues,
	type Decoder,
	getIssueMessage,
	type Issue,
	type Issues,
	type ObjectDecodeIssues,
	type Primitive,
	type RecordDecodeIssues,
	type Resolved,
	type Result,
	type TupleDecodeIssues,
	type TypeKeys,
	type UnionDecodeIssues,
	decoder as katabamiDecoder,
} from "../src";

const {
	array,
	at,
	boolean,
	failed,
	field,
	index,
	int,
	literal,
	map,
	nullable,
	number,
	object,
	oneOrMore,
	optional,
	record,
	string,
	tuple,
	union,
} = katabamiDecoder;

type DecodeResult<T extends Decoder<unknown, unknown, CodecIssue>> = Resolved<
	ReturnType<T["decodeValue"]>
>;

type DecodeStringResult<T extends Decoder<unknown, unknown, CodecIssue>> =
	Resolved<ReturnType<T["decodeString"]>>;

type ExtractIssue<I> = I extends infer U
	? IsBareIssue<U> extends true
		? U
		: U extends UnionDecodeIssues<infer _, infer Issue>
			? Issue
			: U extends TupleDecodeIssues<infer _, infer Issue>
				? Issue
				: U extends ArrayDecodeIssues<Decoder<unknown>, infer Issue>
					? Issue
					: U extends RecordDecodeIssues<
								Decoder<Awaitable<PropertyKey>>,
								Decoder<unknown>,
								infer Issue
						  >
						? Issue
						: U extends ObjectDecodeIssues<
									Record<string, Decoder<unknown>>,
									infer Issue
							  >
							? Issue
							: U extends Issues<infer Issue>
								? Issue
								: never
	: never;

type GetIssues<T extends Result<unknown, Issues>> = [T] extends [
	Result<unknown, infer Is>,
]
	? GetIssuesObject<Is>
	: never;

type GetIssuesFromIssueTuple<T> = {
	readonly [
		K in keyof T as K extends `${number}` ? K : never
	]: T[K] extends Issues ? GetIssuesObject<T[K]> : never;
};

type GetIssuesObject<I> = I extends unknown
	? [I] extends [undefined]
		? undefined
		: I extends UnionDecodeIssues<infer _, infer __>
			? GetIssuesFromIssueTuple<I>
			: [keyof Omit<I, symbol>] extends [never]
				? Record<never, never>
				: { [K in keyof Omit<I, symbol>]: GetIssuesObject<I[K]> }
	: never;

type GetVars<T extends Decoder<unknown>> =
	IssueVars<
		ExtractIssue<T extends Decoder<unknown, unknown, infer I> ? I : never>
	> extends infer Vars
		? [Vars] extends [undefined]
			? undefined
			: NonNullable<Vars>
		: never;

type IsBareIssue<T> = [T] extends [Issue<infer _, infer __, infer ___>]
	? true
	: false;

type IssueVars<I> = I extends { readonly vars: infer Vars } ? Vars : never;

describe("decode issues", () => {
	describe("array", () => {
		const _decoder = array(int());

		test("issue message", () => {
			expectTypeOf<GetVars<typeof _decoder>>().toEqualTypeOf<{
				expected: "type.array";
				received: TypeKeys;
			}>();
		});

		test("array decode issues", () => {
			expectTypeOf<GetIssues<DecodeResult<typeof _decoder>>>().toEqualTypeOf<{
				readonly [key: number]: Record<never, never>;
			}>();
		});
	});

	test("at", () => {
		const _decoder = at(["foo", "bar"], string());
		const _field = field("foo", field("bar", string()));

		expectTypeOf<GetVars<typeof _decoder>>().toEqualTypeOf<
			GetVars<typeof _field>
		>();
	});

	test("boolean", () => {
		const _decoder = boolean();

		expectTypeOf<GetVars<typeof _decoder>>().toEqualTypeOf<{
			expected: "type.boolean";
			received: TypeKeys;
		}>();
	});

	test("failed", () => {
		const _decoder = failed();

		expectTypeOf<GetVars<typeof _decoder>>().toEqualTypeOf<undefined>();

		expectTypeOf<GetIssues<DecodeResult<typeof _decoder>>>().toEqualTypeOf<
			Record<never, never>
		>();
	});

	test("field", () => {
		const _decoder = field("foo", string());

		expectTypeOf<GetVars<typeof _decoder>>().toEqualTypeOf<
			{ expected: "type.object"; received: TypeKeys } | { key: "foo" }
		>();
	});

	test("index", () => {
		const _decoder = index(0, string());

		expectTypeOf<GetVars<typeof _decoder>>().toEqualTypeOf<
			{ expected: "type.array"; received: TypeKeys } | { index: 0 }
		>();
	});

	test("int", () => {
		const _decoder = int();

		expectTypeOf<GetVars<typeof _decoder>>().toEqualTypeOf<{
			expected: "type.integer" | "type.number";
			received: TypeKeys;
		}>();

		expectTypeOf<{
			expected: "type.integer";
			received: "type.float";
		}>().toExtend<GetVars<typeof _decoder>>();
	});

	test("literal", () => {
		const _decoder = literal("foo");

		expectTypeOf<GetVars<typeof _decoder>>().toEqualTypeOf<
			| {
					expected: "foo";
					received: Primitive;
			  }
			| {
					expected: "type.string";
					received: TypeKeys;
			  }
		>();
	});

	test("literal null", () => {
		const _decoder = literal(null);

		expectTypeOf<GetVars<typeof _decoder>>().toEqualTypeOf<
			| {
					expected: "type.null";
					received: TypeKeys;
			  }
			| {
					expected: null;
					received: Primitive;
			  }
		>();
	});

	describe("map", () => {
		const _decoder = map(
			(foo, bar) => ({ ...foo, ...bar }),
			object({ foo: number() }),
			object({ bar: string() }),
		);

		test("issue message", () => {
			expectTypeOf<GetVars<typeof _decoder>>().toEqualTypeOf<{
				expected: "type.object";
				received: TypeKeys;
			}>();
		});

		test("map decode issues", () => {
			expectTypeOf<GetIssues<DecodeResult<typeof _decoder>>>().toEqualTypeOf<
				| {
						readonly bar?: Record<never, never>;
				  }
				| {
						readonly foo?: Record<never, never>;
				  }
			>();
		});
	});

	test("nullable", () => {
		const _decoder = nullable(int());

		expectTypeOf<GetVars<typeof _decoder>>().toEqualTypeOf<{
			expected: "type.integer" | "type.number";
			received: TypeKeys;
		}>();
	});

	test("number", () => {
		const _decoder = number();

		expectTypeOf<GetVars<typeof _decoder>>().toEqualTypeOf<{
			expected: "type.number";
			received: TypeKeys;
		}>();
	});

	describe("object", () => {
		describe("flattened", () => {
			const _decoder = object({
				bar: int(),
				foo: string(),
			});

			test("issue message", () => {
				expectTypeOf<GetVars<typeof _decoder>>().toEqualTypeOf<{
					expected: "type.object";
					received: TypeKeys;
				}>();
			});

			test("object decode issues", () => {
				expectTypeOf<GetIssues<DecodeResult<typeof _decoder>>>().toEqualTypeOf<{
					readonly bar?: Record<never, never>;
					readonly foo?: Record<never, never>;
				}>();
			});
		});

		describe("nested", () => {
			const _decoder = object({
				bar: object({
					foo: string(),
				}),
			});

			test("issue message", () => {
				expectTypeOf<GetVars<typeof _decoder>>().toEqualTypeOf<{
					expected: "type.object";
					received: TypeKeys;
				}>();
			});

			test("object decode issues", () => {
				expectTypeOf<GetIssues<DecodeResult<typeof _decoder>>>().toEqualTypeOf<{
					readonly bar?: {
						readonly foo?: Record<never, never>;
					};
				}>();
			});
		});
	});

	test("oneOrMore", () => {
		const _decoder = oneOrMore(int());

		expectTypeOf<GetVars<typeof _decoder>>().toEqualTypeOf<
			| {
					expected: "type.array";
					received: TypeKeys;
			  }
			| {
					expected: 1;
					received: number;
			  }
		>();
	});

	test("optional", () => {
		const _decoder = optional(int());

		expectTypeOf<GetVars<typeof _decoder>>().toEqualTypeOf<{
			expected: "type.integer" | "type.number";
			received: TypeKeys;
		}>();
	});

	describe("record", () => {
		const _decoder = record(string(), string());

		test("issue message", () => {
			expectTypeOf<GetVars<typeof _decoder>>().toEqualTypeOf<
				| {
						expected: "type.object";
						received: TypeKeys;
				  }
				| { key: string }
			>();
		});

		test("record decode issues", () => {
			expectTypeOf<GetIssues<DecodeResult<typeof _decoder>>>().toExtend<{
				readonly [key: string]: Record<never, never>;
			}>();
		});

		describe("literal keys", () => {
			const _keyed = record(union(literal("a"), literal("b")), int());

			test("issue message", () => {
				expectTypeOf<GetVars<typeof _keyed>>().toEqualTypeOf<
					| {
							expected: "type.object";
							received: TypeKeys;
					  }
					| { key: string }
				>();
			});

			test("invalid keys are not issue paths", () => {
				expectTypeOf<GetIssues<DecodeResult<typeof _keyed>>>().toHaveProperty(
					"a",
				);
				expectTypeOf<GetIssues<DecodeResult<typeof _keyed>>>().toHaveProperty(
					"b",
				);
				expectTypeOf<
					GetIssues<DecodeResult<typeof _keyed>>
				>().not.toHaveProperty("c");
			});
		});
	});

	test("string", () => {
		const _decoder = string();

		expectTypeOf<GetVars<typeof _decoder>>().toEqualTypeOf<{
			expected: "type.string";
			received: TypeKeys;
		}>();
	});

	describe("tuple", () => {
		const _decoder = tuple(int(), string());

		test("issue message", () => {
			expectTypeOf<GetVars<typeof _decoder>>().toEqualTypeOf<
				| {
						expected: "type.array";
						received: TypeKeys;
				  }
				| {
						expected: number;
						received: number;
				  }
			>();
		});

		test("tuple decode issues", () => {
			expectTypeOf<GetIssues<DecodeResult<typeof _decoder>>>().toEqualTypeOf<{
				readonly 0?: Record<never, never>;
				readonly 1?: Record<never, never>;
			}>();
		});
	});

	describe("union", () => {
		const _decoder = union(int(), string());

		test("issue message", () => {
			expectTypeOf<GetVars<typeof _decoder>>().toEqualTypeOf<undefined>();
		});

		test("union decode issues", () => {
			expectTypeOf<GetIssues<DecodeResult<typeof _decoder>>>().toEqualTypeOf<{
				readonly 0: Record<never, never>;
				readonly 1: Record<never, never>;
			}>();
		});

		describe("nested", () => {
			const _decoder = union(
				literal("foo"),
				union(literal("bar"), literal("baz")),
			);

			test("issue message", () => {
				expectTypeOf<GetVars<typeof _decoder>>().toEqualTypeOf<undefined>();
			});

			test("union decode issues", () => {
				expectTypeOf<GetIssues<DecodeResult<typeof _decoder>>>().toEqualTypeOf<{
					readonly 0: Record<never, never>;
					readonly 1: Record<never, never>;
					readonly 2: Record<never, never>;
				}>();
			});
		});
	});

	describe("Decoder methods", () => {
		describe("andThen", () => {
			test("issue message", () => {
				const _decoder = string().andThen(() => literal("foo"));

				expectTypeOf<GetVars<typeof _decoder>>().toEqualTypeOf<
					| { expected: "foo"; received: Primitive }
					| { expected: "type.string"; received: TypeKeys }
				>();

				expectTypeOf<GetIssues<DecodeResult<typeof _decoder>>>().toEqualTypeOf<
					Record<never, never>
				>();
			});

			test("nested decode issues", () => {
				const _decoder = object({ foo: string() }).andThen(() => int());

				expectTypeOf<{
					readonly foo?: Record<never, never>;
				}>().toExtend<GetIssues<DecodeResult<typeof _decoder>>>();
			});

			test("paths from both decoders are readable", () => {
				const decoder = object({
					foo: object({ bar: string() }),
				}).andThen(() =>
					object({
						baz: object({ qux: int() }),
					}),
				);
				const result = decoder.decodeValue({});

				if (result.ok) return;

				expectTypeOf(
					getIssueMessage(result.issues.foo?.bar)?.type,
				).toEqualTypeOf<"string" | undefined>();
				expectTypeOf(
					getIssueMessage(result.issues.baz?.qux)?.type,
				).toEqualTypeOf<"integer" | undefined>();
			});

			test("shared paths keep every nested field", () => {
				const decoder = object({
					user: object({ name: string() }),
				}).andThen(() =>
					object({
						user: object({ age: int() }),
					}),
				);
				const result = decoder.decodeValue({});

				if (result.ok) return;

				expectTypeOf(
					getIssueMessage(result.issues.user?.name)?.type,
				).toEqualTypeOf<"string" | undefined>();
				expectTypeOf(
					getIssueMessage(result.issues.user?.age)?.type,
				).toEqualTypeOf<"integer" | undefined>();
			});

			test("chained andThen keeps every path", () => {
				const decoder = object({ a: string() })
					.andThen(() => object({ b: object({ c: string() }) }))
					.andThen(() => object({ d: int() }));
				const result = decoder.decodeValue({});

				if (result.ok) return;

				expectTypeOf(getIssueMessage(result.issues.a)?.type).toEqualTypeOf<
					"string" | undefined
				>();
				expectTypeOf(getIssueMessage(result.issues.b?.c)?.type).toEqualTypeOf<
					"string" | undefined
				>();
				expectTypeOf(getIssueMessage(result.issues.d)?.type).toEqualTypeOf<
					"integer" | undefined
				>();
			});
		});

		describe("catch", () => {
			test("issue message", () => {
				const _decoder = int().catch(() => {
					return {
						issues: createIssues("custom", "Custom issue"),
						ok: false as const,
					};
				});

				expectTypeOf<GetVars<typeof _decoder>>().toEqualTypeOf<undefined>();

				expectTypeOf<GetIssues<DecodeResult<typeof _decoder>>>().toEqualTypeOf<
					Record<never, never>
				>();
			});
		});

		describe("map", () => {
			test("issue message", () => {
				const _decoder = int().map((value) => value.toString());

				expectTypeOf<GetVars<typeof _decoder>>().toEqualTypeOf<{
					expected: "type.integer" | "type.number";
					received: TypeKeys;
				}>();

				expectTypeOf<
					GetIssues<DecodeResult<typeof _decoder>>
				>().toEqualTypeOf<{}>();
			});
		});
	});

	describe("parseJson", () => {
		test("issue message", () => {
			const _decoder = int();

			expectTypeOf<{
				expected: "type.integer" | "type.number";
				received: TypeKeys;
			}>().toExtend<
				IssueVars<
					ExtractIssue<
						typeof _decoder extends Decoder<unknown, unknown, infer I>
							? I | Issues<Issue<"parseJson", "issue.failedToDecode", never>>
							: never
					>
				>
			>();

			expectTypeOf<
				Issue<"parseJson", "issue.failedToDecode", never>
			>().toExtend<
				ExtractIssue<
					typeof _decoder extends Decoder<unknown, unknown, infer I>
						? I | Issues<Issue<"parseJson", "issue.failedToDecode", never>>
						: never
				>
			>();

			expectTypeOf<
				GetIssues<DecodeStringResult<typeof _decoder>>
			>().toEqualTypeOf<Record<never, never>>();
		});

		test("nested paths stay readable", () => {
			const decoder = object({
				foo: object({ bar: string() }),
			});
			const result = decoder.decodeString('{"foo":{"bar":1}}');

			if (result.ok) return;

			expectTypeOf(getIssueMessage(result.issues.foo?.bar)?.type).toEqualTypeOf<
				"string" | undefined
			>();
			expectTypeOf(getIssueMessage(result.issues)?.type).toEqualTypeOf<
				"object" | "parseJson" | undefined
			>();
		});

		test("array and union indexes stay readable", () => {
			const items = array(object({ name: string() }));
			const itemResult = items.decodeString("[1]");

			if (!itemResult.ok) {
				expectTypeOf(
					getIssueMessage(itemResult.issues[0]?.name)?.type,
				).toEqualTypeOf<"string" | undefined>();
			}

			const choice = union(object({ name: string() }), object({ age: int() }));
			const choiceResult = choice.decodeString("1");

			if (!choiceResult.ok) {
				expectTypeOf(
					getIssueMessage(choiceResult.issues[0]?.name)?.type,
				).toEqualTypeOf<"string" | undefined>();
				expectTypeOf(
					getIssueMessage(choiceResult.issues[1]?.age)?.type,
				).toEqualTypeOf<"integer" | undefined>();
			}
		});
	});
});
