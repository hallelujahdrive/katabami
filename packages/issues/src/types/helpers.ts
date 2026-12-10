/**
 * Convert a union to a tuple.
 */
export type UnionToTuple<U, T extends unknown[] = []> = [U] extends [never]
	? T
	: UnionToTuple<Exclude<U, LastInUnion<U>>, [LastInUnion<U>, ...T]>;

type LastInUnion<U> =
	UnionToIntersection<U extends unknown ? (x: U) => void : never> extends (
		x: infer L,
	) => void
		? L
		: never;

type UnionToIntersection<U> = (
	U extends unknown ? (x: U) => void : never
) extends (x: infer I) => void
	? I
	: never;
