
import {Store} from "./store/store.js"
import {Schema} from "../components/schema.js"
import {Components} from "../components/types.js"
import {makeEntityFactory} from "./parts/entity-factory.js"
import {Entity, EntityId, EntityValues, PresentKeys} from "./types.js"

export class Entities<C extends Components> {
	#store
	#factory
	#entities = new Map<EntityId, Entity<C>>()

	readonly schema

	constructor(readonly components: C) {
		this.schema = new Schema(components)
		this.#store = new Store(this.schema)
		this.#factory = makeEntityFactory(this.schema, this.#store)
	}

	get size() {
		return this.#entities.size
	}

	has(id: EntityId) {
		return this.#entities.has(id)
	}

	get(id: EntityId) {
		return this.#entities.get(id)
	}

	getWith<K extends keyof C>(id: EntityId, ...keys: K[]) {
		const entity = this.get(id)
		if (!entity) return undefined

		for (const key of keys) {
			const column = this.#store.getComponentColumn(this.schema.id(key))

			if (!column.has(id))
				return undefined
		}

		return entity as Entity<C, K>
	}

	set<V extends Partial<EntityValues<C>>>(id: EntityId, values: V) {
		let entity = this.#entities.get(id)

		if (!entity) {
			entity = this.#factory(id)
			this.#entities.set(id, entity)
		}
		else {
			for (const key of Object.keys(this.components)) {
				if (!Object.hasOwn(values, key) || values[key] === undefined)
					this.#store
						.getComponentColumn(this.schema.id(key))
						.remove(id)
			}
		}

		Object.assign(entity, values)
		return entity as Entity<C, PresentKeys<V> & keyof C>
	}

	delete(id: EntityId) {
		if (!this.#entities.delete(id))
			return false

		for (const key of Object.keys(this.components))
			this.#store
				.getComponentColumn(this.schema.id(key))
				.remove(id)

		return true
	}

	[Symbol.iterator]() {
		return this.#entities.entries()
	}

	entries() {
		return this.#entities.entries()
	}

	keys() {
		return this.#entities.keys()
	}

	values() {
		return this.#entities.values()
	}
}

