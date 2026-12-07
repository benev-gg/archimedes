
import {asComponent} from "../types.js"

const defaultVersion = "764108dd23a178f50721e5d0aae20492"

type Options = {
	copy?: boolean
	version?: string
}

export const bytes = ({copy = true, version = defaultVersion}: Options = {}) => (
	asComponent<Uint8Array>({
		version,
		encode: value => copy ? new Uint8Array(value) : value,
		decode: bytes => copy ? new Uint8Array(bytes) : bytes,
	})
)

