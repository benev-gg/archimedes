
import {id} from "./id.js"
import {Id} from "../../types.js"
import {Entities} from "./entities.js"
import {Component, Components} from "../components/types.js"

export type EntityId = Id
export type ComponentsOf<E> = E extends Entities<infer C> ? C : never

export type EntityValue<C extends Component<any>> = (
	C extends Component<infer V>
		? V
		: never
)

export type EntityValues<C extends Components = any> = {
	[K in keyof C]: EntityValue<C[K]>
}

export type Identifiable = {
	readonly [id]: EntityId
}

export type Entity<
	C extends Components,
	K extends keyof C = never,
> = Identifiable & {
	-readonly [P in keyof C]?: EntityValue<C[P]>
} & {
	-readonly [P in K]-?: EntityValue<C[P]>
}

export type Selected<C extends Components, N extends keyof C> = (
	Pick<Entity<C>, N>
		& Partial<Entity<C>>
)

export type EntityEntry<C extends Components = any> = (
	readonly [id: EntityId, entity: Partial<Entity<C>>]
)

export type SelectedEntry<C extends Components, N extends keyof C> = (
	readonly [id: EntityId, values: Selected<C, N>]
)

export type Patch<C extends Components> = {
	[K in keyof C]?: Entity<C>[K] | undefined
}

export type PresentKeys<V> = {
	[K in keyof V]-?: undefined extends V[K] ? never : K
}[keyof V]

