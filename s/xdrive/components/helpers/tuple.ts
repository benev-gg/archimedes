
import {makeId} from "../../../entities/make-id.js"
import {asComponent, type TupleValues, type FixedComponent} from "../types.js"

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

