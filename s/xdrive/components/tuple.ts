
import {Mem} from "./utils/mem.js"
import {makeId} from "../../entities/make-id.js"
import {littleEndian} from "./utils/little-endian.js"
import {isFixedComponent} from "./utils/is-component.js"
import {asComponent, type Component, type FixedComponent, type VariableComponent} from "./types.js"

type TupleValues<C extends Component[]> = {
	[K in keyof C]: C[K] extends Component<infer V> ? V : never
}

export function tuple<const C extends FixedComponent[]>(
		...components: C
	): FixedComponent<TupleValues<C>> {

	if (components.length === 0)
		throw new RangeError("tuple requires at least one sub component")

	return asComponent<TupleValues<C>>({
		version: makeId("tuple", ...components.map(c => c.version)),
		size: components.reduce((sum, c) => sum + c.size, 0),

		write(mem, values) {
			const start = mem.offset
			try {
				for (let i = 0; i < components.length; i++) {
					const component = components[i]!
					component.write(mem, values[i])
					mem.offset += component.size
				}
			}
			finally { mem.offset = start }
		},

		read(mem) {
			const start = mem.offset
			const values: unknown[] = []
			try {
				for (const component of components) {
					values.push(component.read(mem))
					mem.offset += component.size
				}
				return values as TupleValues<C>
			}
			finally { mem.offset = start }
		},
	})
}

export function vtuple<const C extends Component[]>(
		...components: C
	): VariableComponent<TupleValues<C>> {

	if (components.length === 0)
		throw new RangeError("vtuple requires at least one sub component")

	return asComponent<TupleValues<C>>({
		version: makeId("vtuple", ...components.map(c => c.version)),

		encode(values) {
			const payloads: Uint8Array[] = []
			let size = 0

			for (let i = 0; i < components.length; i++) {
				const component = components[i]!

				if (isFixedComponent(component))
					size += component.size
				else {
					const payload = component.encode(values[i])

					if (payload.length > 0xffffffff)
						throw new RangeError("vtuple payload too large")

					payloads.push(payload)
					size += 4 + payload.length
				}
			}

			const mem = new Mem(new Uint8Array(size))
			let p = 0

			for (let i = 0; i < components.length; i++) {
				const component = components[i]!

				if (isFixedComponent(component)) {
					component.write(mem, values[i])
					mem.offset += component.size
				}
				else {
					const payload = payloads[p++]!
					mem.data.setUint32(mem.offset, payload.length, littleEndian)
					mem.offset += 4
					mem.bytes.set(payload, mem.offset)
					mem.offset += payload.length
				}
			}

			return mem.bytes
		},

		decode(bytes) {
			const mem = new Mem(bytes)
			const values: unknown[] = []

			for (const component of components) {
				if (isFixedComponent(component)) {
					values.push(component.read(mem))
					mem.offset += component.size
				}
				else {
					const length = mem.data.getUint32(mem.offset, littleEndian)
					mem.offset += 4

					const end = mem.offset + length
					values.push(component.decode(bytes.subarray(mem.offset, end)))
					mem.offset = end
				}
			}

			return values as TupleValues<C>
		},
	})
}

