
const u16 = "u16"
const u32 = "u32"
const vec3 = "vec3"

type Format = typeof u16 | typeof u32 | typeof vec3
type Schema = Record<string, Format>
type Name<S> = keyof S & string
type Id = string
type Point = {x: number, y: number, z: number}
type VectorInput = readonly [number, number, number] | Point

type Input<F> = F extends typeof vec3 ? VectorInput : number
type Patch<S extends Schema> = {[K in keyof S]?: Input<S[K]> | undefined}
type Value<F> = F extends typeof vec3 ? Vec3 : number
type Entity<S extends Schema> = Partial<{
	-readonly [K in keyof S as S[K] extends typeof vec3 ? never : K]: Value<S[K]>
} & {
	readonly [K in keyof S as S[K] extends typeof vec3 ? K : never]: Value<S[K]>
}>
type Selected<S extends Schema, K extends Name<S>> = Entity<S> & Required<Pick<Entity<S>, K & keyof Entity<S>>>
type Entry<S extends Schema, K extends Name<S> = never> = readonly [Id, Selected<S, K>]

type Ref<K extends string, F extends Format = Format> = Readonly<{
	name: K
	code: number
	format: F
	owner: symbol
}>
type Refs<S extends Schema> = {readonly [K in keyof S]: Ref<K & string, S[K]>}
type Lane = Uint16Array | Uint32Array | Float32Array

// A column object survives capacity changes; its typed arrays need not.
class ScalarColumn {
	lanes: [Uint16Array | Uint32Array]
	constructor(format: typeof u16 | typeof u32, capacity: number) {
		this.lanes = [format === u16 ? new Uint16Array(capacity) : new Uint32Array(capacity)]
	}
}

class VectorColumn {
	lanes: [Float32Array, Float32Array, Float32Array]
	constructor(capacity: number) {
		this.lanes = [new Float32Array(capacity), new Float32Array(capacity), new Float32Array(capacity)]
	}
}

type Column = ScalarColumn | VectorColumn

class Table {
	readonly columns: (Column | undefined)[]
	readonly codes: readonly number[]
	readonly rows: State[] = []
	capacity = 16

	constructor(codes: readonly number[], formats: readonly Format[]) {
		this.codes = codes
		this.columns = Array.from({length: formats.length})
		for (const code of codes) {
			const format = formats[code]!
			this.columns[code] = format === vec3
				? new VectorColumn(this.capacity)
				: new ScalarColumn(format, this.capacity)
		}
	}

	append(state: State) {
		if (this.rows.length === this.capacity) this.grow()
		const row = this.rows.length
		this.rows.push(state)
		return row
	}

	private grow() {
		this.capacity *= 2
		for (const code of this.codes) {
			const column = this.columns[code]!
			for (let i = 0; i < column.lanes.length; i++) {
				const old = column.lanes[i]!
				const Type = old.constructor as new (length: number) => Lane
				const next = new Type(this.capacity)
				next.set(old)
				;(column.lanes as Lane[])[i] = next
			}
		}
	}

	remove(row: number) {
		const last = this.rows.length - 1
		if (row !== last) {
			for (const code of this.codes)
				for (const lane of this.columns[code]!.lanes)
					lane[row] = lane[last]!
			const moved = this.rows[last]!
			this.rows[row] = moved
			moved.row = row
		}
		this.rows.pop()
	}
}

const at = Symbol("entity state")

class State {
	table: Table | undefined
	row = -1
	readonly vectors: (Vec3 | undefined)[] = []
	readonly entry: readonly [Id, object]

	constructor(id: Id, prototype: object) {
		const entity = Object.create(prototype)
		Object.defineProperty(entity, at, {value: this})
		// No accidental own properties shadow the live component accessors.
		Object.preventExtensions(entity)
		this.entry = [id, entity]
	}
}

type Bound = {[at]: State}

function liveTable(state: State) {
	if (!state.table) throw new ReferenceError("entity has despawned")
	return state.table
}

function vectorLanes(state: State, code: number) {
	const column = liveTable(state).columns[code] as VectorColumn | undefined
	if (!column) throw new ReferenceError("entity no longer has this component")
	return column.lanes
}

// A vector is tied to an entity + component, not a physical memory address.
// It follows swaps, growth, and archetype migration.
class Vec3 {
	private readonly state: State
	private readonly code: number
	constructor(state: State, code: number) {
		this.state = state
		this.code = code
	}
	get x() { return vectorLanes(this.state, this.code)[0][this.state.row]! }
	get y() { return vectorLanes(this.state, this.code)[1][this.state.row]! }
	get z() { return vectorLanes(this.state, this.code)[2][this.state.row]! }
	set x(n: number) { vectorLanes(this.state, this.code)[0][this.state.row] = n }
	set y(n: number) { vectorLanes(this.state, this.code)[1][this.state.row] = n }
	set z(n: number) { vectorLanes(this.state, this.code)[2][this.state.row] = n }

	set(x: number, y: number, z: number) {
		const lanes = vectorLanes(this.state, this.code)
		const xs = lanes[0], ys = lanes[1], zs = lanes[2]
		const i = this.state.row
		xs[i] = x
		ys[i] = y
		zs[i] = z
	}

	add(other: Point) {
		const lanes = vectorLanes(this.state, this.code)
		const xs = lanes[0], ys = lanes[1], zs = lanes[2]
		const i = this.state.row
		if (other instanceof Vec3) {
			const source = vectorLanes(other.state, other.code)
			const j = other.state.row
			xs[i] = xs[i]! + source[0][j]!
			ys[i] = ys[i]! + source[1][j]!
			zs[i] = zs[i]! + source[2][j]!
		}
		else {
			xs[i] = xs[i]! + other.x
			ys[i] = ys[i]! + other.y
			zs[i] = zs[i]! + other.z
		}
	}
}

const prototypes = new Map<string, object>()

function makePrototype(refs: readonly Ref<string>[]) {
	const key = JSON.stringify(refs.map(({name, format}) => [name, format]))
	const cached = prototypes.get(key)
	if (cached) return cached
	const prototype = Object.create(Object.prototype)
	for (const {name, code, format} of refs) {
		if (format === vec3) {
			Object.defineProperty(prototype, name, {
				enumerable: true,
				get(this: Bound) {
					const state = this[at]
					if (!liveTable(state).columns[code]) return undefined
					return state.vectors[code]
				},
			})
		}
		else {
			Object.defineProperty(prototype, name, {
				enumerable: true,
				get(this: Bound) {
					const state = this[at]
					return liveTable(state).columns[code]?.lanes[0][state.row]
				},
				set(this: Bound, value: number) {
					const state = this[at]
					const column = liveTable(state).columns[code]
					if (!column) throw new ReferenceError("use update() to add a component")
					column.lanes[0][state.row] = value
				},
			})
		}
	}
	Object.freeze(prototype)
	prototypes.set(key, prototype)
	return prototype
}

type Iteration = {current?: State}

class Query<S extends Schema, K extends Name<S>> implements Iterable<Entry<S, K>> {
	private readonly tables: Table[] = []
	private readonly codes: readonly number[]
	private readonly active: Set<Iteration>

	constructor(codes: readonly number[], active: Set<Iteration>) {
		this.codes = codes
		this.active = active
	}

	consider(table: Table) {
		if (this.codes.every(code => table.columns[code] !== undefined)) this.tables.push(table)
	}

	*[Symbol.iterator](): IterableIterator<Entry<S, K>> {
		const frame: Iteration = {}
		this.active.add(frame)
		try {
			for (const table of this.tables) {
				const rows = table.rows
				for (let i = 0; i < rows.length;) {
					const state = rows[i]!
					frame.current = state
					yield state.entry as Entry<S, K>
					// If the current entity died, visit the swapped-in row next.
					if (rows[i] === state) i++
				}
			}
		}
		finally { this.active.delete(frame) }
	}
}

class Entities<const S extends Schema> {
	readonly components: Refs<S>
	private readonly refs: readonly Ref<string>[]
	private readonly formats: readonly Format[]
	private readonly prototype: object
	private readonly states = new Map<Id, State>()
	private readonly tables = new Map<string, Table>()
	private readonly queries = new Map<string, Query<S, any>>()
	private readonly active = new Set<Iteration>()

	constructor(schema: S) {
		const owner = Symbol("world")
		this.refs = Object.entries(schema).map(([name, format], code) => Object.freeze({name, code, format, owner}))
		this.formats = this.refs.map(ref => ref.format)
		this.components = Object.freeze(Object.fromEntries(this.refs.map(ref => [ref.name, ref]))) as Refs<S>
		this.prototype = makePrototype(this.refs)
	}

	get size() { return this.states.size }
	has(id: Id) { return this.states.has(id) }
	get(id: Id) { return this.states.get(id)?.entry[1] as Entity<S> | undefined }
	got(id: Id) {
		const entity = this.get(id)
		if (!entity) throw new ReferenceError("unknown entity")
		return entity
	}

	private code(ref: Ref<string>) {
		if (this.refs[ref.code] !== ref) throw new TypeError("foreign component reference")
		return ref.code
	}

	select<K extends Name<S>>(...refs: readonly Ref<K>[]): Query<S, K> {
		const codes = [...new Set(refs.map(ref => this.code(ref)))].sort((a, b) => a - b)
		const key = codes.join(",")
		let query = this.queries.get(key)
		if (!query) {
			query = new Query<S, K>(codes, this.active)
			for (const table of this.tables.values()) query.consider(table)
			this.queries.set(key, query)
		}
		return query as Query<S, K>
	}

	getWith<K extends Name<S>>(id: Id, ...refs: readonly Ref<K>[]) {
		const codes = refs.map(ref => this.code(ref))
		const state = this.states.get(id)
		if (!state || !codes.every(code => state.table!.columns[code])) return undefined
		return state.entry[1] as Selected<S, K>
	}

	private table(codes: number[]) {
		codes.sort((a, b) => a - b)
		const key = codes.join(",")
		let table = this.tables.get(key)
		if (!table) {
			table = new Table(codes, this.formats)
			this.tables.set(key, table)
			for (const query of this.queries.values()) query.consider(table)
		}
		return table
	}

	private entries(patch: Patch<S>) {
		return Object.entries(patch).map(([name, value]) => {
			if (!Object.hasOwn(this.components, name)) throw new TypeError(`unknown component ${name}`)
			const ref = this.components[name as Name<S>]
			// Validate/normalize before any structural changes.
			if (value === undefined) return [ref.code, value] as const
			if (ref.format === vec3) {
				const p = Array.isArray(value) ? value : [(value as Point).x, (value as Point).y, (value as Point).z]
				if (p.length !== 3 || typeof p[0] !== "number" || typeof p[1] !== "number" || typeof p[2] !== "number") throw new TypeError(`invalid ${name}`)
				return [ref.code, [p[0]!, p[1]!, p[2]!] as const] as const
			}
			if (typeof value !== "number") throw new TypeError(`invalid ${name}`)
			return [ref.code, value] as const
		})
	}

	private write(state: State, code: number, value: number | readonly [number, number, number]) {
		const lanes = state.table!.columns[code]!.lanes
		if (typeof value === "number") lanes[0][state.row] = value
		else {
			lanes[0][state.row] = value[0]
			lanes[1]![state.row] = value[1]
			lanes[2]![state.row] = value[2]
		}
	}

	private structural() {
		if (this.active.size) throw new Error("structural changes during iteration: only deleting the current entity is allowed")
	}

	private move(state: State, next: Table) {
		const prev = state.table
		if (prev === next) return
		this.structural()
		const row = next.append(state)
		// Clear new components (the physical row may previously have been used).
		for (const code of next.codes) {
			const src = prev?.columns[code]
			const dst = next.columns[code]!
			for (let j = 0; j < dst.lanes.length; j++)
				dst.lanes[j]![row] = src ? src.lanes[j]![state.row]! : 0
		}
		if (prev) prev.remove(state.row)
		state.table = next
		state.row = row
		for (const code of next.codes)
			if (this.formats[code] === vec3)
				state.vectors[code] ??= new Vec3(state, code)
	}

	set(id: Id, values: Patch<S>) {
		const entries = this.entries(values)
		const codes = entries.filter(([, v]) => v !== undefined).map(([code]) => code)
		let state = this.states.get(id)
		if (!state) {
			this.structural()
			state = new State(id, this.prototype)
			this.states.set(id, state)
		}
		this.move(state, this.table(codes))
		for (const [code, value] of entries)
			if (value !== undefined) this.write(state, code, value)
		return id
	}

	update(id: Id, patch: Patch<S>) {
		const state = this.states.get(id)
		if (!state) return false
		const entries = this.entries(patch)
		const codes = new Set(state.table!.codes)
		for (const [code, value] of entries)
			if (value === undefined) codes.delete(code)
			else codes.add(code)
		this.move(state, this.table([...codes]))
		for (const [code, value] of entries)
			if (value !== undefined) this.write(state, code, value)
		return true
	}

	delete(id: Id) {
		const state = this.states.get(id)
		if (!state) return false
		if (this.active.size && (this.active.size !== 1 || this.active.values().next().value?.current !== state))
			throw new Error("can only delete the current entity during an outermost query")
		state.table!.remove(state.row)
		state.table = undefined
		state.row = -1
		this.states.delete(id)
		return true
	}
}

// Proof of concept: rename-safe component references, stable entities, real queries.
const schema = {id: u32, health: u16, position: vec3, velocity: vec3} as const
const makeWorld = () => new Entities(schema)
type World = ReturnType<typeof makeWorld>

const ticks = 100
const capacity = 10_000

function createWorld() {
	const entities = makeWorld()
	for (let i = 0; i < capacity; i++) {
		// Deterministic 128-bit-shaped IDs, separate from the benchmark's numeric id.
		const id = i.toString(16).padStart(32, "0")
		entities.set(id, {
			id: i,
			health: 25 + i % 200,
			position: [i, i % 100, 0],
			velocity: [0.25, 0.5, -0.125],
		})
	}
	return entities
}

function simulate(entities: World) {
	const c = entities.components
	const movers = entities.select(c.position, c.velocity, c.health)
	for (let tick = 0; tick < ticks; tick++) {
		for (const [id, e] of movers) {
			e.position.add(e.velocity)
			if (--e.health === 0) entities.delete(id)
		}
	}
}

function checksum(entities: World) {
	const c = entities.components
	let sum = 0
	for (const [, {id, health, position, velocity}] of entities.select(c.id, c.health, c.position, c.velocity)) {
		sum += id + health
		sum += position.x + position.y + position.z
		sum += velocity.x + velocity.y + velocity.z
	}
	return sum
}

function assert(condition: unknown, message: string) {
	if (!condition) throw new Error(message)
}
function throws(fn: () => unknown, message: string) {
	try { fn() }
	catch { return }
	throw new Error(message)
}

// Exercise the things b3 didn't support, outside the timed benchmark.
function test() {
	const world = makeWorld()
	const c = world.components
	const movers = world.select(c.position, c.velocity)
	const a = world.set("a", {position: [1, 2, 3], velocity: [1, 0, 0]})
	const b = world.set("b", {position: [4, 5, 6], velocity: [0, 1, 0]})
	const entity = world.getWith(b, c.position)!
	const position = entity.position
	assert([...movers].length === 2, "query sees newly created archetype")
	world.delete(a)
	assert(world.get(b) === entity && position.x === 4, "stable across swap")
	for (let i = 0; i < 40; i++) world.set(`extra${i}`, {position: [0, 0, 0], velocity: [0, 0, 0]})
	position.y = 9
	assert(world.getWith(b, c.position)!.position.y === 9, "stable across growth")
	world.update(b, {health: 5, velocity: undefined})
	assert(world.get(b) === entity && entity.position === position && position.y === 9, "stable across migration")
	assert([...movers].length === 40 && world.getWith(b, c.velocity) === undefined, "query excludes missing components")
	const mortal = world.getWith(b, c.health)!
	mortal.health--
	assert(mortal.health === 4, "live scalar mutation")
	world.update(b, {position: undefined})
	throws(() => position.x, "removed vector must not address another entity")
	world.update(b, {position: [7, 8, 9]})
	assert(position.x === 7, "vector follows re-added component")
	world.set(b, {position: [8, 9, 10]})
	assert(world.get(b) === entity && position.x === 8 && world.getWith(b, c.health) === undefined, "set replaces components")
	for (const [id] of movers) world.delete(id)
	assert(world.size === 1, "swap-delete does not skip rows")
	world.delete(b)
	world.set(b, {position: [100, 0, 0]})
	throws(() => position.x, "despawned references stay invalid even after id reuse")
	assert(world.get(b) !== entity, "id reuse creates new identity")
	throws(() => world.select(makeWorld().components.health), "foreign descriptor must fail")
	for (const [id] of world.select(c.position)) {
		throws(() => world.update(id, {health: 1}), "migration during iteration must fail")
		break
	}
	world.update(b, {health: 1}) // break closes the iterator
	assert(world.getWith(b, c.health)!.health === 1, "iterator cleanup")
}

test()

// Same warmup, timed work and checksum as baseline/b1–b4/oldie.
for (let i = 0; i < 5; i++) simulate(createWorld())
const times: number[] = []
for (let i = 0; i < 9; i++) {
	const world = createWorld()
	const start = performance.now()
	simulate(world)
	times.push(performance.now() - start)
	if (world.size !== 6200 || checksum(world) !== 63_596_375)
		throw new Error("bad simulation")
}
times.sort((a, b) => a - b)
console.log(`${times[4]!.toFixed(3)} ms`)

export {}

