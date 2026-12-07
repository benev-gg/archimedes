
export class Mem {
	offset = 0
	readonly data

	constructor(readonly bytes: Uint8Array) {
		this.data = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
	}
}

