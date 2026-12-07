
import {guarantee} from "@e280/stz"
import type {Entities} from "../entities.js"
import {Components} from "../../components/types.js"
import {EntityEntry, EntityId, SelectedEntry} from "../types.js"

type QueryKey = string

type Query<C extends Components> = {
	names: Set<keyof C>
	results: Map<EntityId, EntityEntry<C>>
}

function queryKey(names: string[]) {
	return JSON.stringify(names)
}

function updateQuery(query: Query<any>, entry: EntityEntry) {
	const [id, values] = entry
	for (const name of query.names) {
		if (!Object.hasOwn(values, name)) {
			query.results.delete(id)
			return
		}
	}
	query.results.set(id, entry)
}

export class Selector<C extends Components> {
	#index = new Map<QueryKey, Query<C>>()

	constructor(private entities: Entities<C>) {}

	entityChanged(entry: EntityEntry<C>) {
		for (const query of this.#index.values())
			updateQuery(query, entry)
	}

	entityGone(id: EntityId) {
		for (const query of this.#index.values())
			query.results.delete(id)
	}

	rebuild() {
		for (const query of this.#index.values()) {
			query.results.clear()

			for (const entry of this.entities)
				updateQuery(query, entry)
		}
	}

	#query(names: (keyof C)[]) {
		return guarantee(this.#index, queryKey(names as string[]), () => {
			const query = <Query<C>>{
				names: new Set(names),
				results: new Map(),
			}
			for (const entry of this.entities)
				updateQuery(query, entry)
			return query
		})
	}

	select<N extends keyof C>(...names: N[]) {
		return [...this.#query(names).results.values()] as SelectedEntry<C, N>[]
	}

	first<N extends keyof C>(...names: N[]): SelectedEntry<C, N> | undefined {
		const iterator = this.#query(names).results.entries()
		const first = iterator.next()
		return first.done
			? undefined
			: first.value as SelectedEntry<C, N>
	}
}

