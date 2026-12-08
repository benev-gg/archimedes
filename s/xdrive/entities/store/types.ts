
import {EntityId} from "../types.js"

export type Column<X> = {
	readonly length: number
	has(entityId: EntityId): boolean
	get(entityId: EntityId): X | undefined
	set(entityId: EntityId, value: X): void
	remove(entityId: EntityId): void
}

