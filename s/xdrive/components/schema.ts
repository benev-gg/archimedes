
import {Bimap} from "@e280/stz"
import {hash} from "../common/hash.js"
import {ComponentId, Components} from "./types.js"
import {sortEntries} from "../common/sort-entries.js"

export class Schema<C extends Components = any> {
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

