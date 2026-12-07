
import {got, need} from "@e280/stz"
import {Store} from "./store/types.js"
import {makeStore} from "./store/make.js"
import {Selector} from "./utils/selector.js"
import {assertIdIsValid} from "./utils/is-id.js"
import {Components} from "../components/types.js"
import {storeLoad, storeSave} from "./store/save.js"
import {startRecordingRollback} from "./utils/rollback.js"
import {makeOnBeforeChange} from "./utils/before-change.js"
import {Entity, EntityEntry, EntityId, Patch, Selected} from "./types.js"
import {applyChanges, Changes, startRecordingChanges} from "./store/changes.js"
import {storeCreateEntity, storeDeleteEntity, storeDeleteValue, storeGetValue, storeGetValues, storeWriteValue} from "./store/fns.js"

export type EntitiesReadonly<C extends Components = any> = Omit<Entities<C>, (
	| "clear"
	| "set"
	| "update"
	| "delete"
	| "load"
	| "applyChanges"
	| "startRecordingChanges"
	| "startRecordingRollback"
)>

export class Entities<C extends Components> {
	#store
	#tuples = new Map<EntityId, EntityEntry<C>>()
	#selector = new Selector<C>(this)
	#onBeforeChange = makeOnBeforeChange()

	constructor(public readonly components: C) {
		this.#store = makeStore(components)
	}

	clear() {
		this.#replaceStore(makeStore(this.components))
	}

	get readonly() {
		return this as EntitiesReadonly<C>
	}

	get version() {
		return this.#store.version
	}

	get(id: EntityId): Partial<Entity<C>> | undefined {
		return this.#tuples.get(id)?.[1]
	}

	got(id: EntityId) {
		return need(this, id)
	}

	delete(id: EntityId) {
		this.#onBeforeChange.publish(id)
		this.#selector.entityGone(id)
		this.#tuples.delete(id)
		return storeDeleteEntity(this.#store, id)
	}

	set(id: EntityId, values: Partial<Entity<C>>) {
		assertIdIsValid(id)
		this.#onBeforeChange.publish(id)

		if (!this.#store.addresses.has(id))
			storeCreateEntity(this.#store, id)

		const addresses = this.#store.addresses.get(id)!

		for (const code of [...addresses.keys()]) {
			const name = this.#store.namecoder.name(code)
			if (!Object.hasOwn(values, name))
				storeDeleteValue(this.#store, id, code)
		}

		for (const [name, value] of Object.entries(values)) {
			const code = this.#store.namecoder.code(name)
			if (value === undefined)
				storeDeleteValue(this.#store, id, code)
			else
				storeWriteValue(this.#store, id, code, value)
		}

		let tuple = this.#tuples.get(id)
		const decoded = got(storeGetValues(this.#store, id)) as Partial<Entity<C>>

		if (tuple) {
			const entity = tuple[1]
			for (const name of Object.keys(entity))
				if (!Object.hasOwn(decoded, name))
					delete entity[name as keyof C]

			Object.assign(entity, decoded)
		}
		else {
			tuple = [id, decoded]
			this.#tuples.set(id, tuple)
		}

		this.#selector.entityChanged(tuple)
		return id
	}

	update(id: EntityId, patch: Patch<C>) {
		const tuple = this.#tuples.get(id)
		if (!tuple) return false

		const entity = tuple[1]
		let membershipChanged = false

		for (const [name, value] of Object.entries(patch)) {
			const key = name as keyof C
			const code = this.#store.namecoder.code(name)
			const existed = Object.hasOwn(entity, name)

			this.#onBeforeChange.publish(id, code)

			if (value === undefined) {
				storeDeleteValue(this.#store, id, code)
				delete entity[key]

				if (existed)
					membershipChanged = true
			}
			else {
				storeWriteValue(this.#store, id, code, value)
				entity[key] = storeGetValue(this.#store, id, code)

				if (!existed)
					membershipChanged = true
			}
		}

		if (membershipChanged)
			this.#selector.entityChanged(tuple)

		return true
	}

	getWith<N extends keyof C>(id: EntityId, ...names: N[]) {
		const values = this.get(id)
		if (!values) return undefined
		for (const name of names)
			if (!Object.hasOwn(values, name))
				return undefined
		return values as Selected<C, N>
	}

	get size() {
		return this.#tuples.size
	}

	has(id: EntityId) {
		return this.#tuples.has(id)
	}

	keys() {
		return this.#tuples.keys()
	}

	*values() {
		for (const [, entity] of this.#tuples.values())
			yield entity as Partial<Entity<C>>
	}

	entries(): IterableIterator<EntityEntry<C>> {
		return this.#tuples.values()
	}

	[Symbol.iterator]() {
		return this.entries()
	}

	save() {
		return storeSave(this.#store)
	}

	load(file: Uint8Array) {
		this.#replaceStore(storeLoad(this.components, file))
	}

	select<N extends keyof C>(...componentNames: N[]) {
		return this.#selector.select(...componentNames)
	}

	first<N extends keyof C>(...componentNames: N[]) {
		return this.#selector.first(...componentNames)
	}

	id<N extends keyof C>(...componentNames: N[]) {
		return this.first(...componentNames)?.[0]
	}

	find<N extends keyof C>(...componentNames: N[]) {
		return this.first(...componentNames)?.[1]
	}

	startRecordingRollback() {
		return startRecordingRollback(
			this,
			this.#onBeforeChange,
			id => storeGetValues(this.#store, id),
		)
	}

	startRecordingChanges() {
		return startRecordingChanges(this, this.#onBeforeChange, this.#store)
	}

	applyChanges(changes: Changes) {
		applyChanges(this, this.#store, changes)
	}

	#replaceStore(store: Store) {
		const ids = new Set([
			...this.#store.addresses.keys(),
			...store.addresses.keys(),
		])

		for (const id of ids)
			this.#onBeforeChange.publish(id)

		this.#store = store
		this.#tuples.clear()

		for (const id of store.addresses.keys()) {
			const entity = got(storeGetValues(store, id)) as EntityEntry<C>[1]
			this.#tuples.set(id, [id, entity])
		}

		this.#selector.rebuild()
	}
}

