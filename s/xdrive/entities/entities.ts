
import {Store} from "./store/store.js"
import {Schema} from "../components/schema.js"
import {makeEntityFactory} from "./parts/entity-factory.js"
import {ComponentId, Components} from "../components/types.js"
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

	getWith<K extends keyof C>(
		id: EntityId,
		...componentIds: ComponentId<K>[]
	) {
		const entity = this.get(id)
		if (!entity) return undefined

		for (const componentId of componentIds) {
			const column = this.#store.getComponentColumn(componentId)

			if (!column.has(id))
				return undefined
		}

		return entity as Entity<C, K>
	}

	// getWith<K extends keyof C>(id: EntityId, ...keys: K[]) {
	// 	const entity = this.get(id)
	// 	if (!entity) return undefined
	//
	// 	for (const key of keys) {
	// 		const column = this.#store.getComponentColumn(this.schema.id(key))
	//
	// 		if (!column.has(id))
	// 			return undefined
	// 	}
	//
	// 	return entity as Entity<C, K>
	// }

	set<V extends Partial<EntityValues<C>>>(
			entityId: EntityId,
			values: V & Partial<EntityValues<C>>,
		) {

		let entity = this.#entities.get(entityId)

		if (!entity) {
			entity = this.#factory(entityId)
			this.#entities.set(entityId, entity)
		}
		else {
			for (const [componentId, key] of this.schema.keys.entries()) {
				if (!Object.hasOwn(values, key) || values[key] === undefined)
					this.#store
						.getComponentColumn(componentId)
						.remove(entityId)
			}
		}

		Object.assign(entity, values)
		return entity as Entity<C, PresentKeys<V> & keyof C>
	}

	delete(entityId: EntityId) {
		if (!this.#entities.delete(entityId))
			return false
		this.#store.deleteFromAllColumns(entityId)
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

