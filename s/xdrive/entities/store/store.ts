
import {Column} from "./types.js"
import {Schema} from "../../components/schema.js"
import {FixedColumn} from "./parts/fixed-column.js"
import {VariableColumn} from "./parts/variable-column.js"
import {isFixedComponent} from "../../components/utils/is-component.js"

export class Store {
	#columns

	constructor(schema: Schema<any>) {
		this.#columns = schema.sorted.map(component => (
			isFixedComponent(component)
				? new FixedColumn(component)
				: new VariableColumn(component)
		))
	}

	getComponentColumn<X = any>(id: number) {
		return this.#columns[id] as Column<X>
	}
}

