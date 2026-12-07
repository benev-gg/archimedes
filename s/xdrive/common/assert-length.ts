
export function assertLength<X extends {readonly length: number}>(len: number, stuff: X) {
	if (stuff.length !== len) throw new RangeError("bad length")
	return stuff
}

