
import {Mem} from "../common/mem.js"
import type {Id} from "../../types.js"

// export type ComponentId = number

declare const componentKey: unique symbol

export type ComponentId<K extends PropertyKey = PropertyKey> =
	number & {readonly [componentKey]: K}

export type FixedComponent<Value = any> = Readonly<{
	version: Id
	size: number
	write: (mem: Mem, value: Value) => void
	read: (mem: Mem) => Value
}>

export type VariableComponent<Value = any> = Readonly<{
	version: Id
	encode: (value: Value) => Uint8Array
	decode: (bytes: Uint8Array) => Value
}>

export type Component<Value = any> =
	| FixedComponent<Value>
	| VariableComponent<Value>

export type Components = {[key: string]: Component<any>}

export function asComponent<V>(c: FixedComponent<V>): FixedComponent<V>
export function asComponent<V>(c: VariableComponent<V>): VariableComponent<V>
export function asComponent<V>(c: Component<V>): Component<V> {
	return Object.freeze(c)
}

export const asComponents = <C extends Components>(c: C) => Object.freeze(c)

export type TupleValues<C extends Component[]> = {
	[K in keyof C]: C[K] extends Component<infer V> ? V : never
}

