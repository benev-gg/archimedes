
import {id} from "../id.js"
import {Store} from "../store/store.js"
import {Entity, EntityId} from "../types.js"
import {Schema} from "../../components/schema.js"
import {Components} from "../../components/types.js"

export function makeEntityFactory<C extends Components>(schema: Schema<C>, store: Store) {
	const prototype = {}

	for (const [componentId, key] of schema.keys.entries()) {
		const column = store.getComponentColumn(componentId)

		Object.defineProperty(prototype, key, {
			enumerable: true,

			get() {
				return column.get(this[id])
			},

			set(value) {
				if (value === undefined)
					column.remove(this[id])
				else
					column.set(this[id], value)
			},
		})
	}

	return <K extends keyof C>(entityId: EntityId) => {
		const entity = Object.create(prototype)
		entity[id] = entityId
		return entity as Entity<C, K>
	}
}

