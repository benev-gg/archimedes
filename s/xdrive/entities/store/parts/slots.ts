
import {EntityId} from "../../types.js"

export class Slots {
	#slots = new Map<EntityId, number>()
	#entities: EntityId[] = []

	get length() {
		return this.#entities.length
	}

	has(entity: EntityId) {
		return this.#slots.has(entity)
	}

	get(entity: EntityId) {
		return this.#slots.get(entity)
	}

	add(entity: EntityId) {
		const slot = this.#entities.length
		this.#entities.push(entity)
		this.#slots.set(entity, slot)
		return slot
	}

	remove(entity: EntityId, slot: number) {
		const moved = this.#entities.pop()!

		if (slot !== this.#entities.length) {
			this.#entities[slot] = moved
			this.#slots.set(moved, slot)
		}

		this.#slots.delete(entity)
	}
}

