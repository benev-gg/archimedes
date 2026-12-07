
const ticks = 100
const capacity = 10_000

function createWorld() {
	const id = new Uint32Array(capacity)
	const health = new Uint16Array(capacity)

	const x = new Float32Array(capacity)
	const y = new Float32Array(capacity)
	const z = new Float32Array(capacity)

	const vx = new Float32Array(capacity)
	const vy = new Float32Array(capacity)
	const vz = new Float32Array(capacity)

	for (let i = 0; i < capacity; i++) {
		id[i] = i
		health[i] = 25 + i % 200

		x[i] = i
		y[i] = i % 100
		z[i] = 0

		vx[i] = 0.25
		vy[i] = 0.5
		vz[i] = -0.125
	}

	return {
		count: capacity,
		id, health,
		x, y, z,
		vx, vy, vz,
	}
}

type World = ReturnType<typeof createWorld>
type Cursor = {index: number}

class Health {
	constructor(
		private cursor: Cursor,
		private values: Uint16Array,
	) {}

	get value() { return this.values[this.cursor.index] }
	set value(v: number) { this.values[this.cursor.index] = v }
}

class Vector3 {
	constructor(
		private cursor: Cursor,
		private xs: Float32Array,
		private ys: Float32Array,
		private zs: Float32Array,
	) {}

	get x() { return this.xs[this.cursor.index] }
	set x(v: number) { this.xs[this.cursor.index] = v }

	get y() { return this.ys[this.cursor.index] }
	set y(v: number) { this.ys[this.cursor.index] = v }

	get z() { return this.zs[this.cursor.index] }
	set z(v: number) { this.zs[this.cursor.index] = v }
}

class EntityView {
	index = 0
	readonly health: Health
	readonly position: Vector3
	readonly velocity: Vector3

	constructor(world: World) {
		this.health = new Health(this, world.health)
		this.position = new Vector3(this, world.x, world.y, world.z)
		this.velocity = new Vector3(this, world.vx, world.vy, world.vz)
	}
}

// returning false removes the current entity
function each(
	world: World,
	entity: EntityView,
	callback: (entity: EntityView) => boolean,
) {
	const {id, health, x, y, z, vx, vy, vz} = world
	let {count} = world

	for (let i = 0; i < count;) {
		entity.index = i

		if (callback(entity)) {
			i++
			continue
		}

		// swap-remove dead entity
		const last = --count

		id[i] = id[last]
		health[i] = health[last]

		x[i] = x[last]
		y[i] = y[last]
		z[i] = z[last]

		vx[i] = vx[last]
		vy[i] = vy[last]
		vz[i] = vz[last]
	}

	world.count = count
}

function update({health, position, velocity}: EntityView) {
	position.x += velocity.x
	position.y += velocity.y
	position.z += velocity.z

	health.value -= 1
	return health.value !== 0
}

function simulate(world: World) {
	const entity = new EntityView(world)

	for (let tick = 0; tick < ticks; tick++)
		each(world, entity, update)
}

function checksum(world: World) {
	let sum = 0

	for (let i = 0; i < world.count; i++) {
		sum += world.id[i] + world.health[i]
		sum += world.x[i] + world.y[i] + world.z[i]
		sum += world.vx[i] + world.vy[i] + world.vz[i]
	}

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

