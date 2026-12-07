
const ticks = 100
const capacity = 10_000

const vec3 = Symbol("vec3")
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
type Column<F> = F extends LaneType ? InstanceType<F> : Vec3Column
type Columns<S> = {readonly [K in keyof S]: Column<S[K]>}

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

class Rows {
	private readonly lanes: Lane[]
	count: number
	depth = 0

	constructor(lanes: Lane[], count: number) {
		this.lanes = lanes
		this.count = count
	}

	despawn(i: number) {
		if (this.depth !== 1) throw new Error("despawn needs an outer scan")
		if (!Number.isInteger(i) || i < 0 || i >= this.count) throw new RangeError("invalid row")
		const last = --this.count
		for (const lane of this.lanes) lane[i] = lane[last]
	}
}

type ActiveRows = Readonly<Pick<Rows, "count" | "despawn">>

function defineWorld<const S extends Schema>(schema: S) {
	const definitions = Object.entries(schema)
	return (count: number) => {
		if (!Number.isSafeInteger(count) || count < 0) throw new RangeError("invalid entity count")
		const lanes: Lane[] = []
		const fields = new Map<string, Lane | Vec3Column>()
		for (const [key, format] of definitions) {
			if (format === vec3) {
				const column = new Vec3Column(count)
				lanes.push(column.x, column.y, column.z)
				fields.set(key, column)
			}
			else {
				const lane = new format(count)
				lanes.push(lane)
				fields.set(key, lane)
			}
		}

		const block = new Rows(lanes, count)
		return {
			get count() { return block.count },

			select<K extends keyof S & string>(...keys: K[]) {
				const entries = keys.map(key => {
					const column = fields.get(key)
					if (!column) throw new Error(`unknown component ${key}`)
					return [key, column] as const
				})
				const columns = Object.fromEntries(entries) as Columns<Pick<S, K>>
				return {
					scan(visit: (columns: Columns<Pick<S, K>>, rows: ActiveRows) => void) {
						block.depth++
						try { visit(columns, block) }
						finally { block.depth-- }
					},
				}
			},
		}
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
	const all = world.select("id", "health", "position", "velocity")
	all.scan(({id, health, position, velocity}, rows) => {
		for (let i = 0; i < rows.count; i++) {
			sum += id[i] + health[i]
			sum += position.x[i] + position.y[i] + position.z[i]
			sum += velocity.x[i] + velocity.y[i] + velocity.z[i]
		}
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

