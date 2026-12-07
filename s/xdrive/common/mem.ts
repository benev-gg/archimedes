
export class Mem {
	readonly data

	constructor(
			readonly bytes: Uint8Array,
			public offset = 0,
		) {
		this.data = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
	}
}

