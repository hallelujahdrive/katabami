<p align="center">
  <picture>
    <source
      media="(prefers-color-scheme: dark)"
      srcset="./assets/logo-dark.svg"
    />
    <source
      media="(prefers-color-scheme: light)"
      srcset="./assets/logo-light.svg"
    />
    <img
      src="./assets/logo-light.svg"
      alt="Katabami"
      width="300"
    />
  </picture>
</p>

[![CI](https://github.com/hallelujahdrive/katabami/actions/workflows/ci.yml/badge.svg)](https://github.com/hallelujahdrive/katabami/actions/workflows/ci.yml)

Katabami is a TypeScript library for decoding and encoding JSON.

Compose small decoders or encoders into a larger codec. A decoder turns
unknown JSON into a typed `Result`. An encoder checks a value whose type is
already known and can serialize it back to JSON. Failures keep a nested issue
tree, so you can report errors in the same shape as the value. Decoders and
encoders implement [Standard Schema](https://standardschema.dev/).

## Motivation

Katabami follows [elm/json](https://package.elm-lang.org/packages/elm/json/latest/):
a small set of type-level codecs, composed into larger ones. There is no
constraint DSL (`min`, `email`, `regex`, and so on). The primitive building
blocks are the types themselves (`string`, `int`, `object`, `union`, …).

Decoding takes serialized data from a boundary (HTTP, storage, a worker) and
recovers typed values on this side. Encoding takes a typed value, checks it
with the same combinators, and writes JSON back out. Success yields a value
the type system can trust; failure yields issues that explain why it could
not.

## Features

- **A minimal type DSL, in the spirit of elm/json.** The combinators are the
  types themselves (`string`, `int`, `object`, `union`, …). You compose those
  into the shape you want. There is no separate constraint language.
- **Types flow both ways.** `k.Infer` reads the produced type off a decoder
  or an encoder. The same combinators also take a generic, so you can start
  from a type and build a codec that must match it.

```ts
import * as k from "katabami";

const fromDecoder = k.decoder.object({
  age: k.decoder.int(),
  name: k.decoder.string(),
});

type User = k.Infer<typeof fromDecoder>;
// { age: number; name: string }

const fromType = k.decoder.object<User>({
  age: k.decoder.int(),
  name: k.decoder.string(),
});

const encoded = k.encoder.object<User>({
  age: k.encoder.int(),
  name: k.encoder.string(),
});
```

- **Async and sync compose the same way.** A codec that returns a `Promise`
  (`map`, `andThen`, `lazy`) nests inside `object`, `array`, and the rest
  exactly like a synchronous one. Decoding goes through `decodeValue` /
  `decodeString`, and encoding through `encodeValue` / `encodeString`. The
  result is a `Promise` only when the codec is async.
- **Issues follow the value’s structure.** Failures are not a flat list first.
  `issues` is a nested object you can read like the value:
  `issues.user?.address?.zip`. `getIssueMessage` pulls the message off any
  node.

```ts
import * as k from "katabami";

const decoder = k.decoder.object({
  user: k.decoder.object({
    age: k.decoder.int(),
    name: k.decoder.string(),
  }),
});

const result = decoder.decodeValue({ user: { age: "20", name: "Ada" } });

if (!result.ok) {
  k.getIssueMessage(result.issues.user?.age)?.format();
  // "Expected number, but received string."
}
```

- **[Standard Schema](https://standardschema.dev/) compatible.** Every decoder
  and encoder implements Standard Schema v1 (`vendor: "katabami"`), so it works
  with any Standard Schema consumer.

## Packages

This repository is a pnpm workspace:

| Package                                         | Description                                     |
| ----------------------------------------------- | ----------------------------------------------- |
| [`katabami`](packages/katabami)                 | Decoders, encoders, and Standard Schema         |
| [`@katabami/issues`](packages/issues)           | Issue trees for any Standard Schema failure     |
| [`@katabami/json-schema`](packages/json-schema) | JSON Schema generation and Standard JSON Schema |
| [`@katabami/i18next`](packages/i18next)         | i18next message formatting (`en` / `ja`)        |

## Install

```sh
pnpm add katabami
# npm install katabami
```

Optional integrations:

```sh
pnpm add @katabami/issues
pnpm add @katabami/json-schema
pnpm add @katabami/i18next i18next
```

## Quick start

```ts
import * as k from "katabami";

const user = k.decoder.object({
  age: k.decoder.int(),
  name: k.decoder.string(),
  tags: k.decoder.optional(k.decoder.array(k.decoder.string())),
});

type User = k.Infer<typeof user>;
// { age: number; name: string; tags: string[] | undefined }

const result = user.decodeValue({ age: 20, name: "Ada" });

if (result.ok) {
  console.log(result.value.name);
} else {
  console.log(k.getIssueMessage(result.issues)?.format());
}
```

`decodeString` parses JSON first, then decodes:

```ts
user.decodeString('{"age":20,"name":"Ada"}');
```

The same decoder and encoder APIs, including their types, can be imported from subpaths:

```ts
import * as d from "katabami/decoder";
import * as e from "katabami/encoder";

const name: d.Decoder<string> = d.string();
type Name = d.Infer<typeof name>;

const encodedName: e.Encoder<string> = e.string();
encodedName.encodeValue("Ada");
```

## Decoders

### Primitives

| Decoder            | Accepts                                              |
| ------------------ | ---------------------------------------------------- |
| `string()`         | `string`                                             |
| `boolean()`        | `boolean`                                            |
| `int()`            | integers (`Number.isInteger`)                        |
| `number()`         | any `number`                                         |
| `literal(value)`   | a literal (`string`, `number`, `boolean`, or `null`) |
| `value()`          | anything (typed as `unknown` by default)             |
| `succeed(value)`   | anything; always returns `value`                     |
| `failed(message?)` | nothing; always fails with `message`                 |

`failed()` uses `"issue.failedToDecode"`, which formats to `"Failed to decode."`.
`failed("Expected an integer.")` uses that string as the issue message. A
built-in message key is formatted the same way as other issues.

### Structure

```ts
import * as k from "katabami";

k.decoder.array(k.decoder.string());
k.decoder.oneOrMore(k.decoder.string()); // [string, ...string[]]
k.decoder.tuple(k.decoder.string(), k.decoder.int());
k.decoder.record(k.decoder.string(), k.decoder.int()); // Record<string, number>
k.decoder.union(k.decoder.string(), k.decoder.int());
k.decoder.nullable(k.decoder.string()); // string | null
k.decoder.optional(k.decoder.string()); // string | undefined (null/undefined → undefined)
```

`object` strips missing/`undefined` properties and keeps `null`:

```ts
import * as k from "katabami";

const decoder = k.decoder.object({
  name: k.decoder.string(),
  nickname: k.decoder.optional(k.decoder.string()),
});

decoder.decodeValue({ name: "Ada" });
// { ok: true, value: { name: "Ada" } }
```

### Extraction

Read a nested field without decoding the whole object:

```ts
import * as k from "katabami";

k.decoder.field("name", k.decoder.string());
k.decoder.at(["person", "name"], k.decoder.string());
k.decoder.index(0, k.decoder.int());
```

`at(["person", "name"], string())` is the same as
`field("person", field("name", string()))`.

### Combining values

`map` runs several decoders against the **same** input, then combines the
results. `.map()` on a decoder transforms an already decoded value.

```ts
import * as k from "katabami";

const pair = k.decoder.map(
  (foo, bar) => ({ bar, foo }),
  k.decoder.field("foo", k.decoder.string()),
  k.decoder.field("bar", k.decoder.int()),
);

pair.decodeValue({ bar: 1, foo: "x" });
// { ok: true, value: { bar: 1, foo: "x" } }
```

`lazy` defers decoder construction (useful for recursive types):

```ts
import * as k from "katabami";

type Node = { children: Node[]; name: string };

const node: k.Decoder<Node> = k.decoder.lazy(() =>
  k.decoder.object({
    children: k.decoder.array(node),
    name: k.decoder.string(),
  }),
);
```

## Encoders

Encoders accept a value whose type is already known, check it, and produce a
`Result`. `encodeString` serializes a successful value with `JSON.stringify`.
The combinators match the decoders (`array`, `tuple`, `union`, `lazy`, and
the rest). `k.encoder.map` runs several encoders on the same input. `.map()`
transforms the encoded value.

`optional` accepts `null` or `undefined` and encodes that as `undefined`.
The input type includes `null`; the output type includes `undefined`.

`encoder.from(decoder)` reuses a decoder as an encoder. It accepts that
decoder's input and checks it with the same codec.

```ts
import * as k from "katabami";

const user = k.encoder.object({
  age: k.encoder.int(),
  name: k.encoder.string(),
  nickname: k.encoder.optional(k.encoder.string()),
});

user.encodeValue({ age: 20, name: "Ada" });
// { ok: true, value: { age: 20, name: "Ada" } }

user.encodeString({ age: 20, name: "Ada" });
// { ok: true, value: '{"age":20,"name":"Ada"}' }
```

`field`, `index`, and `at` can omit the inner encoder. The value at that path is returned as-is. Pass an encoder when that value should be checked.

Specify the input type first, then the path. TypeScript infers the path literal from the following call:

```ts
type User = { person: { name: string } };

k.encoder.field<{ name: string }>()("name");
k.encoder.index<[string, number]>()(0);
k.encoder.at<User>()(["person", "name"]);

k.encoder.index<[string, number]>()(0, k.encoder.string());
```

## Results and issues

`decodeValue`, `decodeString`, `encodeValue`, and `encodeString` return a
`Result`:

```ts
type Result<T, I> = { ok: true; value: T } | { ok: false; issues: I };
```

Issues are a nested object (or array for unions) that follows the input shape.
`getIssueMessage` reads the message attached to a node:

```ts
import * as k from "katabami";

const decoder = k.decoder.object({
  foo: k.decoder.object({
    bar: k.decoder.string(),
  }),
});

const result = decoder.decodeValue({ foo: { bar: 1 } });

if (!result.ok) {
  k.getIssueMessage(result.issues)?.format();
  // "One or more object properties failed validation."
  k.getIssueMessage(result.issues.foo?.bar)?.format();
  // "Expected string, but received number."
}
```

`unwrapResult` returns the value, or throws `CodecError`.
The second argument can be a message string or a formatter; omitted, the
error message is `"Failed"`.

```ts
const value = k.unwrapResult(decoder.decodeValue({ foo: { bar: "ok" } }));
```

`flattenIssues` turns that tree into Standard Schema `{ message, path }[]`.
Pass a formatter as the second argument to format messages while flattening.
Those paths stay literal types, so `unflattenIssues` can rebuild the tree
without a generic. A union comes back as an array of members. Messages stay
pre-formatted.

```ts
import * as k from "katabami";

const decoder = k.decoder.object({
  foo: k.decoder.object({
    bar: k.decoder.string(),
  }),
});

const result = decoder.decodeValue({ foo: { bar: 1 } });

if (!result.ok) {
  const flattened = k.flattenIssues(result.issues);
  // [
  //   { message: "One or more object properties failed validation.", path: undefined },
  //   { message: "One or more object properties failed validation.", path: ["foo"] },
  //   { message: "Expected string, but received number.", path: ["foo", "bar"] },
  // ]

  const restored = k.unflattenIssues(flattened);
  k.getIssueMessage(restored)?.format();
  // "One or more object properties failed validation."
  k.getIssueMessage(restored.foo?.bar)?.format();
  // "Expected string, but received number."
  k.getIssueMessage(restored.foo?.bar)?.message;
  // already a formatted string
}
```

`@katabami/issues` exports the same `createIssues`, `flattenIssues`, and
`unflattenIssues` without decoders or encoders. Use it on any Standard Schema
issue list. There, `createIssues` accepts any string. Import it from `katabami`
when you want autocomplete for `issue.*` messages and `type.*` names.
`katabami` depends on `@katabami/issues@^0.5.0`, so 0.5.x installs one copy.
Loading two versions throws: each copy keeps issue metadata in its own WeakMap.

```ts
import { createIssues, flattenIssues, unflattenIssues } from "@katabami/issues";

const restored = unflattenIssues([
  { message: "root failed" },
  { message: "nested failed", path: ["user", "name"] },
]);
```

`serializeResult` / `deserializeResult` apply that to a whole `Result`.
Success is passed through; failure issues are flattened so the value is JSON-safe.
After `JSON.parse`, pass `typeof decoder` or `typeof encoder` to restore
typed paths.

```ts
import * as k from "katabami";

const decoder = k.decoder.object({
  foo: k.decoder.object({
    bar: k.decoder.string(),
  }),
});

const result = decoder.decodeValue({ foo: { bar: 1 } });
const serialized = k.serializeResult(result);
const parsed = JSON.parse(JSON.stringify(serialized));
const restored = k.deserializeResult<typeof decoder>(parsed);

if (!restored.ok) {
  k.getIssueMessage(restored.issues.foo?.bar)?.format();
  // "Expected string, but received number."
}
```

`unflattenIssues` also accepts Standard Schema `PathSegment` objects (`{ key }`):

```ts
import * as k from "katabami";

const restored = k.unflattenIssues([
  { message: "root failed", path: undefined },
  { message: "nested failed", path: [{ key: "foo" }] },
]);

k.getIssueMessage(restored.foo)?.format();
// "nested failed"
```

Custom issues use `createIssues`:

```ts
import * as k from "katabami";

const decoder = k.decoder.string().catch(() => ({
  issues: k.createIssues("custom", "Custom issue"),
  ok: false,
}));
```

`catch` can also recover by returning `{ ok: true, value }`.

## Methods

Decoders and encoders share `map`, `andThen`, `catch`, and the schema getters.
Decoding and encoding each have their own entry points.

| Method                | Purpose                           |
| --------------------- | --------------------------------- |
| `decodeValue(value)`  | Decode an unknown value           |
| `decodeString(json)`  | `JSON.parse`, then decode         |
| `encodeValue(value)`  | Encode a typed value              |
| `encodeString(value)` | Encode, then `JSON.stringify`     |
| `map(fn)`             | Transform a successful value      |
| `andThen(fn)`         | Continue with another codec       |
| `catch(fn)`           | Recover or remap issues           |
| `getInputSchema()`    | Accepted-value schema for plugins |
| `getOutputSchema()`   | Produced-value schema for plugins |

```ts
import * as k from "katabami";

const port = k.decoder
  .string()
  .map(Number)
  .andThen((n) =>
    Number.isInteger(n)
      ? k.decoder.succeed(n)
      : k.decoder.failed("Expected an integer."),
  );
```

## Async

If `map`, `andThen`, or `lazy` returns a `Promise`, the codec becomes async.
`decodeValue` / `decodeString`, or `encodeValue` / `encodeString`, return
`Promise<Result<...>>`.

```ts
import * as k from "katabami";

const decoder = k.decoder.string().map(async (id) => fetchUser(id));

const result = await decoder.decodeValue("42");
```

## Standard Schema

Every decoder and encoder implements Standard Schema v1 (`vendor: "katabami"`):

```ts
import * as k from "katabami";

const user = k.decoder.object({
  age: k.decoder.int(),
  name: k.decoder.string(),
});

const result = user["~standard"].validate({ age: 20, name: "Ada" });

if (result.issues) {
  console.log(result.issues);
} else {
  console.log(result.value);
}

const length = k.encoder.string().map((value) => value.length);

length["~standard"].validate("Ada");
// { value: 3 }
```

Pass a custom formatter through `libraryOptions`:

```ts
import * as k from "katabami";

const user = k.decoder.object({
  age: k.decoder.int(),
  name: k.decoder.string(),
});

user["~standard"].validate(input, {
  libraryOptions: { formatter },
});
```

A codec that returns its input unchanged has the same Standard Schema input
and output. `map` and `andThen` keep that input and replace the output.
`k.Infer` is the decoded value of a decoder and the encoded value of an
encoder. `~standard.validate` awaits a returned `Promise`, so
`StandardSchemaV1.InferOutput` is the resolved value.

```ts
import * as k from "katabami";

const length = k.decoder.string().map((value) => value.length);

type Input = k.StandardSchemaV1.InferInput<typeof length>;
// string

type Output = k.StandardSchemaV1.InferOutput<typeof length>;
// number
```

An async `map` or `andThen` leaves `k.Infer` as a `Promise`. Standard Schema
output is the value `validate` returns after that `Promise` settles:

```ts
import * as k from "katabami";

const length = k.decoder.string().map(async (value) => value.length);

type Decoded = k.Infer<typeof length>;
// Promise<number>

type Output = k.StandardSchemaV1.InferOutput<typeof length>;
// number
```

`toStandardJsonSchema` uses these same input and output types. Calling
`jsonSchema.output()` on `map` or `andThen` raises `OutputSchemaAccessError`.

## JSON Schema

`@katabami/json-schema` converts a decoder, an encoder, or `getInputSchema()`
output to JSON Schema. Targets: `draft-2020-12` (default), `draft-07`,
`openapi-3.0`.
`toStandardJsonSchema` implements
[Standard JSON Schema](https://standardschema.dev/json-schema).

```ts
import { toJsonSchema, toStandardJsonSchema } from "@katabami/json-schema";
import * as k from "katabami";

const decoder = k.decoder.object({
  age: k.decoder.int(),
  name: k.decoder.optional(k.decoder.string()),
});

toJsonSchema(decoder);
// {
//   $schema: "https://json-schema.org/draft/2020-12/schema",
//   type: "object",
//   properties: { age: { type: "integer" }, name: { type: ["string", "null"] } },
//   required: ["age"]
// }

toJsonSchema(decoder, { target: "draft-07" });
toStandardJsonSchema(decoder)["~standard"].jsonSchema.input({
  target: "openapi-3.0",
});
```

Async `getInputSchema()` is not supported by `toJsonSchema`. Resolve the schema
first, then convert.

`getInputSchema()` is the accepted **input**. `getOutputSchema()` is the produced
value. For most codecs they match. `field`, `index`, and `at` keep the
container as input and use the inner codec's schema as output. `map` and
`andThen` keep the input schema and make the output schema inaccessible
(`OutputSchemaAccessError`). Optional constraint fields (`format`, `pattern`,
`minLength`, `minimum`, `maxItems`, …) are converted automatically.

## Plugin authors

`katabami/dev` exports `replaceSchema` to attach accepted-value constraints
without changing decode behavior. It is not part of the main `katabami` entry.
Pass a `CodecSchema` to set input and output together, or `{ input, output }`
to set them separately. Omit a side to keep the current schema.

```ts
import * as k from "katabami";
import { replaceSchema } from "katabami/dev";

export const date = () =>
  replaceSchema(
    k.decoder.string().andThen((value) => {
      const parsed = new Date(value);
      return Number.isNaN(parsed.getTime())
        ? k.decoder.failed("Expected an ISO 8601 date-time.")
        : k.decoder.succeed(parsed);
    }),
    { input: { format: "date-time", kind: "string" } },
  );
```

## i18next

`@katabami/i18next` ships English and Japanese resources. Register
`initKatabami` with i18next.

```ts
import { createFormatter, initKatabami, resources } from "@katabami/i18next";
import i18next from "i18next";
import * as k from "katabami";

await i18next.use(initKatabami).init({
  interpolation: { escapeValue: false },
  lng: "ja",
  resources: {
    en: { translation: resources.en },
    ja: { translation: resources.ja },
  },
});

const format = createFormatter(i18next.t);
const result = k.decoder.string().decodeValue(1);

if (!result.ok) {
  k.getIssueMessage(result.issues)?.format(format);
  // 文字列が期待されましたが、数値でした。

  const flattened = k.flattenIssues(result.issues, format);
  // [{ message: "文字列が期待されましたが、数値でした。", path: undefined }]

  const restored = k.unflattenIssues(flattened);
  k.getIssueMessage(restored)?.format();
  // 文字列が期待されましたが、数値でした。
}
```

## Development

Tooling is managed with [devbox](https://www.jetify.com/devbox). From the
repository root:

```sh
devbox run -- pnpm install
devbox run -- pnpm test -- --run
devbox run -- pnpm test:typecheck -- --run
devbox run -- pnpm build
devbox run -- pnpm check
```

## Release

Bump every workspace package, commit, and tag:

```sh
devbox run -- pnpm release -- patch
devbox run -- pnpm release -- minor
devbox run -- pnpm release -- prerelease --preid beta
devbox run -- pnpm release -- 0.1.0 --push
```

`--push` also pushes the commit and tag. A `v*` tag triggers GitHub Actions
to publish [Release Drafter](https://github.com/release-drafter/release-drafter)
notes and the npm packages. Merges to `main` keep the next draft release up to
date.

## License

Copyright (C) 2025-2026 hallelujahdrive.

Released under the [DO WHAT THE FUCK YOU WANT TO PUBLIC LICENSE](LICENSE)
(WTFPL Version 2). See [wtfpl.net](http://www.wtfpl.net/) for the license
home page.
