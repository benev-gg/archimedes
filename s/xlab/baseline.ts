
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

function simulate(world: World) {
	const {id, health, x, y, z, vx, vy, vz} = world
	let {count} = world

	for (let tick = 0; tick < ticks; tick++) {
		for (let i = 0; i < count;) {

			// movement
			x[i] += vx[i]
			y[i] += vy[i]
			z[i] += vz[i]

			// health decay
			health[i] -= 1

			if (health[i] !== 0) {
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
	}

	world.count = count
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

