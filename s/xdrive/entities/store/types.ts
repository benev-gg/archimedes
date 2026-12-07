
import {Id} from "../../../types.js"

export type Column<T> = {
	readonly length: number
	has(entity: Id): boolean
	get(entity: Id): T | undefined
	set(entity: Id, value: T): void
	remove(entity: Id): void
}

