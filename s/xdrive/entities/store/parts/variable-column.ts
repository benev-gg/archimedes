
import {Slots} from "./slots.js"
import {Column} from "../types.js"
import {EntityId} from "../../types.js"
import {VariableComponent} from "../../../components/types.js"

export class VariableColumn<T> implements Column<T> {
	#slots = new Slots()
	#blobs: Uint8Array[] = []

	constructor(readonly component: VariableComponent<T>) {}

	get length() {
		return this.#slots.length
	}

	has(entity: EntityId) {
		return this.#slots.has(entity)
	}

	get(entity: EntityId) {
		const slot = this.#slots.get(entity)
		return slot === undefined
			? undefined
			: this.component.decode(this.#blobs[slot]!)
	}

	set(entity: EntityId, value: T) {
		const bytes = this.component.encode(value)
		const slot = this.#slots.get(entity)
			?? this.#slots.add(entity)
		this.#blobs[slot] = bytes
	}

	remove(entity: EntityId) {
		const slot = this.#slots.get(entity)
		if (slot === undefined) return

		const moved = this.#blobs.pop()!

		if (slot !== this.#blobs.length)
			this.#blobs[slot] = moved

		this.#slots.remove(entity, slot)
	}
}

