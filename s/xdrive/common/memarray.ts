
import {Mem} from "./mem.js"

export type SlotIndex = number

export class Memarray {
	#pages: Mem[] = []
	#length = 0

	constructor(
		readonly stride: number,
		readonly pageCapacity: number,
	) {}

	get length() {
		return this.#length
	}

	at(slot: SlotIndex) {
		const pageIndex = Math.floor(slot / this.pageCapacity)
		const pageOffset = (slot % this.pageCapacity) * this.stride

		const page = this.#pages[pageIndex] ??= new Mem(
			new Uint8Array(this.stride * this.pageCapacity),
		)

		page.offset = pageOffset
		return page
	}

	add(): SlotIndex {
		return this.#length++
	}

	remove(slot: SlotIndex): SlotIndex {
		const target = this.at(slot)
		const offset = target.offset
		const last = this.#length - 1

		if (slot !== last) {
			const source = this.at(last)
			const bytes = source.bytes.subarray(
				source.offset,
				source.offset + this.stride,
			)
			target.bytes.set(bytes, offset)
		}

		this.#length--
		return last
	}
}

