
const ticks = 100
const capacity = 10_000

const vec3 = Symbol("vec3")
const despawn = Symbol("despawn")
const at = Symbol("cursor")
const u16 = Uint16Array
const u32 = Uint32Array

const game = defineWorld({
	id: u32,
	health: u16,
	position: vec3,
	velocity: vec3,
})

declare const process: {argv: readonly string[]}
const bulk = typeof process !== "undefined" && process.argv.includes("--scan")
const simulate = bulk ? simulateColumns : simulateEntities

function simulateEntities(world: World) {
	const movers = world.select("position", "velocity", "health")
	for (let tick = 0; tick < ticks; tick++)
		movers.each(e => {
			e.position.add(e.velocity)
			if (--e.health === 0) return despawn
		})
}

function simulateColumns(world: World) {
	const movers = world.select("position", "velocity", "health")
	for (let tick = 0; tick < ticks; tick++)
		movers.scan(({position, velocity, health}, rows) => {
			for (let i = 0; i < rows.count;) {
				position.add(i, velocity)
				// Despawning swaps a fresh entity into i. Visit it before advancing.
				if (--health[i] === 0) rows.despawn(i)
				else i++
			}
		})
}

type LaneType = typeof Uint16Array | typeof Uint32Array | typeof Float32Array
type Lane = Uint16Array | Uint32Array | Float32Array
type Schema = Record<string, LaneType | typeof vec3>

class Cursor {
	row = -1

	get index() {
		if (this.row < 0) throw new ReferenceError("no current entity")
		return this.row
	}
}

type Row = {[at]: Cursor}
type Point = {x: number, y: number, z: number}

class Vec3 {
	private readonly cursor: Cursor
	private readonly xs: Float32Array
	private readonly ys: Float32Array
	private readonly zs: Float32Array

	constructor(cursor: Cursor, column: Vec3Column) {
		this.cursor = cursor
		this.xs = column.x
		this.ys = column.y
		this.zs = column.z
	}

	get x() { return this.xs[this.cursor.index] }
	get y() { return this.ys[this.cursor.index] }
	get z() { return this.zs[this.cursor.index] }
	set x(n: number) { this.xs[this.cursor.index] = n }
	set y(n: number) { this.ys[this.cursor.index] = n }
	set z(n: number) { this.zs[this.cursor.index] = n }

	set(x: number, y: number, z: number) {
		this.x = x
		this.y = y
		this.z = z
	}

	add(other: Point) {
		const i = this.cursor.index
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

class Vec3Column {
	readonly x: Float32Array
	readonly y: Float32Array
	readonly z: Float32Array

	constructor(count: number) {
		this.x = new Float32Array(count)
		this.y = new Float32Array(count)
		this.z = new Float32Array(count)
	}

	set(i: number, x: number, y: number, z: number) {
		this.x[i] = x
		this.y[i] = y
		this.z[i] = z
	}

	add(i: number, other: Vec3Column) {
		this.x[i] += other.x[i]
		this.y[i] += other.y[i]
		this.z[i] += other.z[i]
	}
}

type Column<F> = F extends LaneType ? InstanceType<F> : Vec3Column
type Columns<S> = {readonly [K in keyof S]: Column<S[K]>}
type Storage = {column: Lane | Vec3Column, bind(row: Row): void}
type Allocate = (count: number, lanes: Lane[]) => Storage

function prepare(name: string, format: Schema[string]): Allocate {
	if (format === vec3)
		return (count, lanes) => {
			const column = new Vec3Column(count)
			lanes.push(column.x, column.y, column.z)
			return {
				column,
				bind(row) {
					Object.defineProperty(row, name, {enumerable: true, value: new Vec3(row[at], column)})
				},
			}
		}

	// Compile the accessor pair once per schema field, before any worlds exist.
	const slot = Symbol(name)
	type BoundRow = Row & {[slot]: Lane}
	const descriptor = {
		enumerable: true,
		get(this: BoundRow) { return this[slot][this[at].index] },
		set(this: BoundRow, n: number) { this[slot][this[at].index] = n },
	}
	return (count, lanes) => {
		const column = new format(count)
		lanes.push(column)
		return {
			column,
			bind(row) {
				Object.defineProperty(row, slot, {value: column})
				Object.defineProperty(row, name, descriptor)
			},
		}
	}
}

function defineWorld<const S extends Schema>(schema: S) {
	const fields = Object.entries(schema).map(([key, format]) => [key, prepare(key, format)] as const)
	return (count: number) => {
		if (!Number.isSafeInteger(count) || count < 0) throw new RangeError("invalid entity count")
		const lanes: Lane[] = []
		const storage = new Map(fields.map(([key, allocate]) => [key, allocate(count, lanes)] as const))
		const block = new Block(lanes, count)
		return {
			get count() { return block.count },
			select<K extends keyof S & string>(...keys: K[]) {
				const cursor = new Cursor()
				const row = {[at]: cursor}
				const entries = [...new Set(keys)].map(key => {
					const field = storage.get(key)
					if (!field) throw new Error(`unknown component ${key}`)
					field.bind(row)
					return [key, field.column] as const
				})
				const columns = Object.fromEntries(entries)
				// Both projections contain exactly the components named by K.
				type Selected = Pick<S, K>
				return new Selection(block, cursor, row as unknown as View<Selected>, columns as Columns<Selected>)
			},
		}
	}
}

class Block {
	readonly lanes: Lane[]
	count: number
	depth = 0

	constructor(lanes: Lane[], count: number) {
		this.lanes = lanes
		this.count = count
	}

	despawn(i: number) {
		if (this.depth !== 1) throw new Error("despawn requires an outer scan")
		if (!Number.isInteger(i) || i < 0 || i >= this.count) throw new RangeError("invalid row")
		const last = --this.count
		for (const lane of this.lanes)
			lane[i] = lane[last]
	}
}

type ActiveRows = Readonly<Pick<Block, "count" | "despawn">>

class Selection<E, C> {
	private readonly block: Block
	private readonly cursor: Cursor
	private readonly entity: E
	private readonly columns: C

	constructor(block: Block, cursor: Cursor, entity: E, columns: C) {
		this.block = block
		this.cursor = cursor
		this.entity = entity
		this.columns = columns
	}

	// The row and its vectors are borrowed until the callback returns.
	each(visit: (e: E) => void | typeof despawn) {
		const {block, cursor, entity} = this
		const previous = cursor.row
		block.depth++
		let live = block.count
		try {
			for (let i = 0; i < live;) {
				cursor.row = i
				if (visit(entity) === despawn) {
					block.despawn(i)
					live = block.count
				}
				else i++
			}
		}
		finally {
			cursor.row = previous
			block.depth--
		}
	}

	// The callback owns the loop. Despawning swaps the last live row into its index.
	scan(visit: (columns: C, rows: ActiveRows) => void) {
		const {block, columns} = this
		block.depth++
		try { visit(columns, block) }
		finally { block.depth-- }
	}
}

function createWorld() {
	const world = game(capacity)
	const all = world.select("id", "health", "position", "velocity")
	all.scan(({id, health, position, velocity}, rows) => {
		for (let i = 0; i < rows.count; i++) {
			id[i] = i
			health[i] = 25 + i % 200
			position.set(i, i, i % 100, 0)
			velocity.set(i, 0.25, 0.5, -0.125)
		}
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

