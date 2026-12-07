
import {Slots} from "./slots.js"
import {Column} from "../types.js"
import {EntityId} from "../../types.js"
import {Memarray} from "../../../common/memarray.js"
import {FixedComponent} from "../../../components/types.js"

export class FixedColumn<T> implements Column<T> {
	#slots = new Slots()
	#memory: Memarray

	constructor(readonly component: FixedComponent<T>) {
		this.#memory = new Memarray(component.size, 1024)
	}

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
			: this.component.read(this.#memory.at(slot))
	}

	set(entity: EntityId, value: T) {
		let slot = this.#slots.get(entity)

		if (slot === undefined) {
			slot = this.#memory.add()

			try {
				this.component.write(this.#memory.at(slot), value)
			}
			catch (error) {
				this.#memory.remove(slot)
				throw error
			}

			this.#slots.add(entity)
		}
		else {
			this.component.write(this.#memory.at(slot), value)
		}
	}

	remove(entity: EntityId) {
		const slot = this.#slots.get(entity)
		if (slot === undefined) return

		this.#memory.remove(slot)
		this.#slots.remove(entity, slot)
	}
}

