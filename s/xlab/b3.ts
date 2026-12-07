
const ticks = 100
const capacity = 10_000

const vec3 = Symbol("vec3")
const despawn = Symbol("despawn")
const at = Symbol("row")
const data = Symbol("lanes")
const u16 = Uint16Array
const u32 = Uint32Array

const game = defineWorld({
	id: u32,
	health: u16,
	position: vec3,
	velocity: vec3,
})

function simulate(world: World) {
	const movers = world.select("position", "velocity", "health")
	for (let tick = 0; tick < ticks; tick++)
		movers.each(e => {
			e.position.add(e.velocity)
			if (--e.health === 0) return despawn
		})
}

type LaneType = typeof Uint16Array | typeof Uint32Array | typeof Float32Array
type Lane = InstanceType<LaneType>
type Schema = Record<string, LaneType | typeof vec3>
type Row = {[at]: number, [data]: Lane[], [key: symbol]: unknown}

function liveIndex(row: Row) {
	const i = row[at]
	if (i < 0) throw new ReferenceError("entity has despawned")
	return i
}

type Point = {x: number, y: number, z: number}

class Vec3 {
	private readonly row: Row
	private readonly xs: Lane
	private readonly ys: Lane
	private readonly zs: Lane

	constructor(row: Row, offset: number) {
		this.row = row
		this.xs = row[data][offset]
		this.ys = row[data][offset + 1]
		this.zs = row[data][offset + 2]
	}

	get x() { return this.xs[liveIndex(this.row)] }
	get y() { return this.ys[liveIndex(this.row)] }
	get z() { return this.zs[liveIndex(this.row)] }
	set x(n: number) { this.xs[liveIndex(this.row)] = n }
	set y(n: number) { this.ys[liveIndex(this.row)] = n }
	set z(n: number) { this.zs[liveIndex(this.row)] = n }

	set(x: number, y: number, z: number) {
		this.x = x
		this.y = y
		this.z = z
	}

	add(other: Point) {
		const i = liveIndex(this.row)
		this.xs[i] += other.x
		this.ys[i] += other.y
		this.zs[i] += other.z
	}
}

type Field<F> = F extends LaneType ? number : Vec3
type View<S> = {
	-readonly [K in keyof S as S[K] extends LaneType ? K : never]: number
} & {
	readonly [K in keyof S as S[K] extends LaneType ? never : K]: Field<S[K]>
}

function defineWorld<const S extends Schema>(schema: S) {
	const types: LaneType[] = []
	const vectors: {slot: symbol, offset: number}[] = []
	const prototype = Object.create(null)
	const names = new Set(Object.keys(schema))

	for (const [name, type] of Object.entries(schema)) {
		const offset = types.length
		if (type === vec3) {
			types.push(Float32Array, Float32Array, Float32Array)
			const slot = Symbol(name)
			vectors.push({slot, offset})
			Object.defineProperty(prototype, name, {
				enumerable: true,
				get(this: Row) {
					liveIndex(this)
					return this[slot]
				},
			})
		}
		else {
			types.push(type)
			// One accessor pair per field, shared by all entities and worlds.
			Object.defineProperty(prototype, name, {
				enumerable: true,
				get(this: Row) { return this[data][offset][liveIndex(this)] },
				set(this: Row, n: number) { this[data][offset][liveIndex(this)] = n },
			})
		}
	}

	return (count: number) => {
		if (!Number.isSafeInteger(count) || count < 0) throw new RangeError("invalid entity count")
		const lanes = types.map(Type => new Type(count))
		const rows: (Row & View<S>)[] = []
		for (let i = 0; i < count; i++) {
			// Component accessors live on the prototype. Each row owns its vector views.
			const row: Row = Object.create(prototype)
			row[at] = i
			row[data] = lanes
			for (const {slot, offset} of vectors)
				row[slot] = new Vec3(row, offset)
			rows.push(row as Row & View<S>)
		}

		const block = new Block(lanes, rows)
		return {
			get count() { return rows.length },
			select<K extends keyof S & string>(...keys: K[]) {
				for (const key of keys)
					if (!names.has(key)) throw new Error(`unknown component ${key}`)
				// Narrow the visible fields while preserving the identity of each row.
				return {
					each(visit: (e: View<Pick<S, K>>) => void | typeof despawn) {
						// Every row in this block has the complete schema.
						block.each(visit as (e: Row & View<S>) => void | typeof despawn)
					},
				}
			},
		}
	}
}

class Block<E extends Row> {
	private readonly lanes: Lane[]
	private readonly rows: E[]
	private depth = 0

	constructor(lanes: Lane[], rows: E[]) {
		this.lanes = lanes
		this.rows = rows
	}

	each(visit: (entity: E) => void | typeof despawn) {
		const {rows} = this
		this.depth++
		try {
			for (let i = 0; i < rows.length;) {
				if (visit(rows[i]) === despawn) this.remove(i)
				else i++
			}
		}
		finally { this.depth-- }
	}

	private remove(i: number) {
		if (this.depth > 1) throw new Error("cannot despawn during a nested scan")
		const {rows} = this
		const last = rows.length - 1
		const dead = rows[i]
		const moved = rows[last]
		for (const lane of this.lanes)
			lane[i] = lane[last]
		rows[i] = moved
		moved[at] = i
		rows.pop()
		dead[at] = -1
	}
}

function createWorld() {
	const world = game(capacity)
	let id = 0
	world.select("id", "health", "position", "velocity").each(e => {
		e.id = id
		e.health = 25 + id % 200
		e.position.set(id, id % 100, 0)
		e.velocity.set(0.25, 0.5, -0.125)
		id++
	})
	return world
}

type World = ReturnType<typeof createWorld>

function checksum(world: World) {
	let sum = 0
	world.select("id", "health", "position", "velocity").each(e => {
		const {position, velocity} = e
		sum += e.id + e.health
		sum += position.x + position.y + position.z
		sum += velocity.x + velocity.y + velocity.z
	})
	return sum
}

// warmup
for (let i = 0; i < 5; i++)
	simulate(createWorld())

// benchmark
const times: number[] = []

for (let i = 0; i < 9; i++) {
	const world = createWorld()

	const start = performance.now()
	simulate(world)
	times.push(performance.now() - start)

	if (world.count !== 6200 || checksum(world) !== 63_596_375)
		throw new Error("bad simulation")
}

// report median
times.sort((a, b) => a - b)
console.log(`${times[4].toFixed(3)} ms`)

