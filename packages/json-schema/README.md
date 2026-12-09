# @katabami/json-schema

JSON Schema generation for [Katabami](https://github.com/hallelujahdrive/katabami)
decoders and encoders. Also implements
[Standard JSON Schema](https://standardschema.dev/json-schema).

Converts a decoder, an encoder, or `getInputSchema()` output to JSON Schema.
Targets: `draft-2020-12` (default), `draft-07`, `openapi-3.0`.

## Install

```sh
pnpm add katabami @katabami/json-schema
# npm install katabami @katabami/json-schema
```

## Quick start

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
`andThen` keep the input schema and make the output schema inaccessible.
`toJsonSchema(codec, { io: "output" })` and
`toStandardJsonSchema(codec)["~standard"].jsonSchema.output()` read that
output schema from a decoder or an encoder. Optional constraint fields
(`format`, `pattern`, `minLength`, `minimum`, `maxItems`, …) are converted
automatically.

## Documentation

https://github.com/hallelujahdrive/katabami#json-schema

## License

Copyright (C) 2025-2026 hallelujahdrive.

Released under the [DO WHAT THE FUCK YOU WANT TO PUBLIC LICENSE](https://github.com/hallelujahdrive/katabami/blob/main/LICENSE)
(WTFPL Version 2).
