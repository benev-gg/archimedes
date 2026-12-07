
import {makeId} from "../entities/make-id.js"
import {Entities} from "../entities/entities.js"
import {asComponents} from "../components/types.js"
import {u16, u32, vec3} from "../components/schema.js"

const ticks = 100
const capacity = 10_000

function createWorld() {
	const entities = new Entities(asComponents({
		id: u32,
		health: u16,
		position: vec3,
		velocity: vec3,
	}))

	for (let i = 0; i < capacity; i++)
		entities.set(makeId(), {
			id: i,
			health: 25 + i % 200,
			position: [i, i % 100, 0],
			velocity: [0.25, 0.5, -0.125],
		})

	return entities
}

type World = ReturnType<typeof createWorld>

function simulate(entities: World) {
	for (let tick = 0; tick < ticks; tick++) {
		for (const [key, {position, velocity, health}] of entities.select("position", "velocity", "health")) {
			const nextHealth = health - 1
			entities.update(key, {
				position: [
					position[0] + velocity[0],
					position[1] + velocity[1],
					position[2] + velocity[2],
				],
				health: nextHealth,
			})

			if (nextHealth === 0)
				entities.delete(key)
		}
	}
}

function checksum(entities: World) {
	let sum = 0

	for (const [, {id, health, position, velocity}] of entities.select("id", "health", "position", "velocity")) {
		sum += id + health
		sum += position[0] + position[1] + position[2]
		sum += velocity[0] + velocity[1] + velocity[2]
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

	if (world.size !== 6200 || checksum(world) !== 63_596_375)
		throw new Error("bad simulation")
}

// report median
times.sort((a, b) => a - b)
console.log(`${times[4].toFixed(3)} ms`)

