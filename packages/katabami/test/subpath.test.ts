import * as d from "katabami/decoder";
import * as e from "katabami/encoder";
import { describe, expect, test } from "vitest";

describe("subpath exports", () => {
	test("decodes from katabami/decoder", () => {
		expect(d.string().decodeValue("ok")).toEqual({ ok: true, value: "ok" });
	});

	test("encodes from katabami/encoder", () => {
		expect(e.string().encodeValue("ok")).toEqual({ ok: true, value: "ok" });
		expect(e.string().encodeString("ok")).toEqual({
			ok: true,
			value: '"ok"',
		});
	});
});
