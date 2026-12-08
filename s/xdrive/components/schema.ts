
import {hash} from "../common/hash.js"
import {ComponentId, Components} from "./types.js"
import {sortEntries} from "../common/sort-entries.js"

export class Schema<C extends Components = any> {
	readonly hash
	readonly codecs
	readonly keys
	readonly ids

	constructor(readonly components: C) {
		const entries = Object.entries(components).sort(sortEntries)
		this.hash = hash(...entries.flatMap(([key, c]) => [key, c.version]))
		this.codecs = entries.map(c => c[1])
		this.keys = entries.map(([key]) => key) as (keyof C)[]
		this.ids = Object.fromEntries(
			entries.map(([key], id) => [key, id])
		) as {readonly [K in keyof C]: ComponentId<K>}
	}

	get(id: ComponentId) {
		return this.codecs[id]!
	}

	key(id: ComponentId) {
		return this.keys[id]!
	}

	byKey(key: keyof C) {
		return this.components[key]
	}
}

