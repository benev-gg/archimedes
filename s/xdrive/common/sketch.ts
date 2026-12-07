
import {Bimap} from "@e280/stz"
import type {Id} from "../../types.js"
import {Memarray} from "./memarray.js"
import {sortEntries} from "./sort-entries.js"
import {hash} from "../../entities/utils/hash.js"
import {isFixedComponent} from "../components/utils/is-component.js"
import {Components, FixedComponent, VariableComponent} from "../components/types.js"

export type ComponentId = number

export class Schema<C extends Components> {
	#ids
	readonly hash
	readonly sorted

	constructor(readonly components: C) {
		const entries = Object.entries(components).sort(sortEntries)
		this.#ids = new Bimap<keyof C, ComponentId>(entries.map(([key], id) => [key, id]))
		this.hash = hash(...entries.flatMap(([key, c]) => [key, c.version]))
		this.sorted = entries.map(c => c[1])
	}

	id(key: keyof C) {
		return this.#ids.get(key)!
	}

	key(id: ComponentId) {
		return this.#ids.keyOf(id)!
	}

	get(id: ComponentId) {
		return this.sorted[id]!
	}
}

export class Store {
	#columns

	constructor(schema: Schema<any>) {
		this.#columns = schema.sorted.map(component => (
			isFixedComponent(component)
				? new FixedColumn(component)
				: new VariableColumn(component)
		))
	}

	getComponentColumn<X = any>(id: number) {
		return this.#columns[id] as Column<X>
	}
}


export type Column<T> = {
	readonly length: number
	has(entity: Id): boolean
	get(entity: Id): T | undefined
	set(entity: Id, value: T): void
	remove(entity: Id): void
}

export class Slots {
	#slots = new Map<Id, number>()
	#entities: Id[] = []

	get length() {
		return this.#entities.length
	}

	has(entity: Id) {
		return this.#slots.has(entity)
	}

	get(entity: Id) {
		return this.#slots.get(entity)
	}

	add(entity: Id) {
		const slot = this.#entities.length
		this.#entities.push(entity)
		this.#slots.set(entity, slot)
		return slot
	}

	remove(entity: Id, slot: number) {
		const moved = this.#entities.pop()!

		if (slot !== this.#entities.length) {
			this.#entities[slot] = moved
			this.#slots.set(moved, slot)
		}

		this.#slots.delete(entity)
	}
}

export class FixedColumn<T> implements Column<T> {
	#slots = new Slots()
	#memory: Memarray

	constructor(readonly component: FixedComponent<T>) {
		this.#memory = new Memarray(component.size, 1024)
	}

	get length() {
		return this.#slots.length
	}

	has(entity: Id) {
		return this.#slots.has(entity)
	}

	get(entity: Id) {
		const slot = this.#slots.get(entity)
		return slot === undefined
			? undefined
			: this.component.read(this.#memory.at(slot))
	}

	set(entity: Id, value: T) {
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

	remove(entity: Id) {
		const slot = this.#slots.get(entity)
		if (slot === undefined) return

		this.#memory.remove(slot)
		this.#slots.remove(entity, slot)
	}
}

export class VariableColumn<T> implements Column<T> {
	#slots = new Slots()
	#blobs: Uint8Array[] = []

	constructor(readonly component: VariableComponent<T>) {}

	get length() {
		return this.#slots.length
	}

	has(entity: Id) {
		return this.#slots.has(entity)
	}

	get(entity: Id) {
		const slot = this.#slots.get(entity)
		return slot === undefined
			? undefined
			: this.component.decode(this.#blobs[slot]!)
	}

	set(entity: Id, value: T) {
		const bytes = this.component.encode(value)
		const slot = this.#slots.get(entity)
			?? this.#slots.add(entity)
		this.#blobs[slot] = bytes
	}

	remove(entity: Id) {
		const slot = this.#slots.get(entity)
		if (slot === undefined) return

		const moved = this.#blobs.pop()!

		if (slot !== this.#blobs.length)
			this.#blobs[slot] = moved

		this.#slots.remove(entity, slot)
	}
}

