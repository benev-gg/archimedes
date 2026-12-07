
import {Json} from "@e280/stz"
import {asComponent} from "../types.js"

const textEncoder = new TextEncoder()
const textDecoder = new TextDecoder()
const defaultVersion = "70ff6e2383fafeb83e54350349ab2818"

type Options = {
	version?: string
}

export const json = <X extends Json = Json>({version = defaultVersion}: Options = {}) => (
	asComponent<X>({
		version,
		encode: value => textEncoder.encode(JSON.stringify(value)),
		decode: bytes => JSON.parse(textDecoder.decode(bytes)),
	})
)

