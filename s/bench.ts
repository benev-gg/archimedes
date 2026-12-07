
import {count} from "@e280/stz"
import {makeId} from "./entities/make-id.js"
import {Entities} from "./entities/entities.js"
import {i8, vec3} from "./components/schema.js"
import {asComponents} from "./components/types.js"

const iterations = 100
const population = 10_000

const entities = new Entities(asComponents({
	bleed: i8,
	health: i8,
	position: vec3,
	velocity: vec3,
}))

for (const _ of count(population))
	entities.set(makeId(), {
		bleed: 1,
		health: 100,
		position: [0, 0, 0],
		velocity: [1, 2, 3],
	})

function simulate() {

	// movement
	for (const [id, {position, velocity}] of entities.select("position", "velocity")) {
		entities.update(id, {
			position: [
				position[0] + velocity[0],
				position[1] + velocity[1],
				position[2] + velocity[2],
			],
		})
	}

	// bleeding
	for (const [id, {health, bleed}] of entities.select("health", "bleed")) {
		entities.update(id, {
			health: health > 0 ? health - bleed : 100,
		})
	}
}

// warmup
for (const _ of count(20))
	simulate()

// benchmark
const start = performance.now()

for (const _ of count(iterations))
	simulate()

const elapsed = performance.now() - start
const perTick = elapsed / iterations

console.log({
	population,
	iterations,
	elapsed,
	msPerTick: perTick,
	ticksPerSecond: 1000 / perTick,
	updatesPerSecond: population * iterations * 2 / (elapsed / 1000),
})

