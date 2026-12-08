
import {expect, suite, test} from "@e280/science"
import {makeId} from "../entities/make-id.js"
import {Entities} from "./entities/entities.js"
import {json} from "./components/helpers/json.js"
import {asComponents} from "./components/types.js"
import {vec3} from "./components/basics/vectors.js"
import {bytes} from "./components/helpers/bytes.js"
import {i8} from "./components/basics/primitives.js"
import { id } from "./entities/id.js"

const setupComponents = () => asComponents({
	health: i8,
	position: vec3,
	data: json(),
	payload: bytes(),
})

export default suite.only({
	"set and get entity with component": test(async() => {
		const entities = new Entities(setupComponents())
		const entity = entities.set(makeId(), {health: 100})
		expect(entity.health).is(100)
	}),

	"set and get": test(async() => {
		const entities = new Entities(setupComponents())
		const e = entities.set(makeId(), {health: 100})

		expect(e.health).is(100)
		expect(entities.get(e[id])).is(e)
		expect(entities.get(makeId())).is(undefined)
	}),

	"identity": test(async() => {
		const entities = new Entities(setupComponents())
		const a = entities.set(makeId(), {health: 100})
		const b = entities.set(makeId(), {health: 50})

		expect(a).not.is(b)
		expect(a[id]).not.is(b[id])
		expect(entities.set(a[id], {health: 75})).is(a)
		expect(a.health).is(75)
	}),

	"set patches": test(async() => {
		const entities = new Entities(setupComponents())
		const e = entities.set(makeId(), {
			health: 100,
			position: [1, 2, 3],
		})

		entities.set(e[id], {health: 50})

		expect(e.health).is(50)
		expect(e.position).deep([1, 2, 3])
	}),

	"live accessors": test(async() => {
		const entities = new Entities(setupComponents())
		const e = entities.set(makeId(), {health: 100})

		e.health = 50
		expect(entities.get(e[id])!.health).is(50)

		e.position = [1, 2, 3]
		expect(entities.get(e[id])!.position).deep([1, 2, 3])
	}),

	"remove component": test(async() => {
		const entities = new Entities(setupComponents())
		const e = entities.set(makeId(), {health: 100})

		entities.set(e[id], {health: undefined})

		expect(e.health).is(undefined)
		expect(entities.has(e[id])).is(true)
	}),

	"value semantics": test(async() => {
		const entities = new Entities(setupComponents())
		const e = entities.set(makeId(), {position: [1, 2, 3]})

		const position = e.position!
		position[0] = 99

		expect(e.position).deep([1, 2, 3])

		e.position = position
		expect(e.position).deep([99, 2, 3])
	}),

	"getWith": test(async() => {
		const entities = new Entities(setupComponents())
		const e = entities.set(makeId(), {health: 0})

		expect(entities.getWith(e[id], "health")).is(e)
		expect(entities.getWith(e[id], "position")).is(undefined)

		e.position = [1, 2, 3]

		expect(entities.getWith(e[id], "health", "position")).is(e)
	}),

	"variable components": test(async() => {
		const entities = new Entities(setupComponents())
		const e = entities.set(makeId(), {
			data: {wizard: true},
			payload: new Uint8Array([1, 2, 3]),
		})

		expect(e.data).deep({wizard: true})
		expect([...e.payload!]).deep([1, 2, 3])
	}),

	"empty entity": test(async() => {
		const entities = new Entities(setupComponents())
		const e = entities.set(makeId(), {})

		expect(entities.size).is(1)
		expect(entities.has(e[id])).is(true)
		expect(entities.get(e[id])).is(e)
	}),

	"delete": test(async() => {
		const entities = new Entities(setupComponents())
		const e = entities.set(makeId(), {health: 100})

		entities.delete(e[id])

		expect(entities.size).is(0)
		expect(entities.has(e[id])).is(false)
		expect(entities.get(e[id])).is(undefined)
	}),

	"slot reuse": test(async() => {
		const entities = new Entities(setupComponents())
		const a = entities.set(makeId(), {health: 10})
		const b = entities.set(makeId(), {health: 20})

		entities.delete(a[id])
		const c = entities.set(makeId(), {health: 30})

		expect(b.health).is(20)
		expect(c.health).is(30)
		expect(entities.size).is(2)
	}),




})

