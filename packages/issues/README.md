# @katabami/issues

Issue trees for [Standard Schema](https://standardschema.dev/) failures.
`createIssues` builds a nested tree, `flattenIssues` writes `{ message, path }[]`,
and `unflattenIssues` rebuilds the tree. No decoder or encoder dependency.

[Katabami](https://github.com/hallelujahdrive/katabami) re-exports this API.
Importing `katabami` adds autocomplete for its `issue.*` message keys and
`type.*` names on `createIssues`. This package accepts any string.

## Install

```sh
pnpm add @katabami/issues
# npm install @katabami/issues
```

## Quick start

```ts
import {
  createIssues,
  flattenIssues,
  getIssueMessage,
  unflattenIssues,
} from "@katabami/issues";

const issues = createIssues("object", "Invalid user", undefined, {
  name: createIssues("string", "Expected a string", {
    expected: "string",
    received: "number",
  }),
});

const flattened = flattenIssues(issues);
// [
//   { message: "Invalid user", path: undefined },
//   { message: "Expected a string", path: ["name"] },
// ]

const restored = unflattenIssues(flattened);
getIssueMessage(restored.name)?.message;
// "Expected a string"
```

`unflattenIssues` accepts any Standard Schema issue list, including
`{ key }` path segments:

```ts
const restored = unflattenIssues([
  { message: "root failed" },
  { message: "nested failed", path: [{ key: "foo" }] },
]);

getIssueMessage(restored.foo)?.format();
// "nested failed"
```

`format()` interpolates `{{key}}` and `{{key, quoteString}}`. Call
`setDefaultFormatter` to replace that with your own catalog. Importing
`katabami` installs its catalog automatically.

Issue metadata is stored in a WeakMap inside this package. Loading a second
version throws, because that copy has a different map and `getIssueMessage`
cannot see issues created by the other one. Install a single version.
`katabami` depends on `^0.5.0`, so 0.5.x releases can share one copy.

## License

Copyright (C) 2025-2026 hallelujahdrive.

Released under the [DO WHAT THE FUCK YOU WANT TO PUBLIC LICENSE](https://github.com/hallelujahdrive/katabami/blob/main/LICENSE)
(WTFPL Version 2).
