
import {hex, Json} from "@e280/stz"
import {tuple} from "./tuple.js"
import {Id} from "../../types.js"
import {asComponent} from "./types.js"
import {littleEndian} from "./utils/little-endian.js"

export const bool = asComponent<boolean>({
	version: "abbf2bd9163054c5b0f3819b33041476",
	size: 1,
	write: ({bytes, offset}, value) => bytes[offset] = value ?1 :0,
	read: ({bytes, offset}) => (bytes[offset]! !== 0),
})

export const id = asComponent<Id>({
	version: "3f06f73563d2a4d529ce8e7337a744ee",
	size: 16,
	read: ({bytes, offset}) => hex(bytes.subarray(offset, offset + 16)),
	write: ({bytes, offset}, value) => bytes.set(hex.toBytes(value), offset),
})

export const u8 = asComponent<number>({
	version: "d4a89c076ef83b20f25e96dfc5705e00",
	size: 1,
	write: ({bytes, offset}, x) => bytes[offset] = x,
	read: ({bytes, offset}) => bytes[offset]!,
})

export const u16 = asComponent<number>({
	version: "2f5924fae4c7604a6f2b79d8ac735327",
	size: 2,
	write: ({data, offset}, x) => data.setUint16(offset, x, littleEndian),
	read: ({data, offset}) => data.getUint16(offset, littleEndian),
})

export const u32 = asComponent<number>({
	version: "3a2027117722ad4220f0b2082d21a711",
	size: 4,
	write: ({data, offset}, x) => data.setUint32(offset, x, littleEndian),
	read: ({data, offset}) => data.getUint32(offset, littleEndian),
})

export const i8 = asComponent<number>({
	version: "f08c13a29db557f6d04e90848c66770e",
	size: 1,
	write: ({data, offset}, x) => data.setInt8(offset, x),
	read: ({data, offset}) => data.getInt8(offset),
})

export const i16 = asComponent<number>({
	version: "569187b062a88366cee61e7ff0b2248d",
	size: 2,
	write: ({data, offset}, x) => data.setInt16(offset, x, littleEndian),
	read: ({data, offset}) => data.getInt16(offset, littleEndian),
})

export const i32 = asComponent<number>({
	version: "fac7a25850a9c7e05f83e1f9d6ee217b",
	size: 4,
	write: ({data, offset}, x) => data.setInt32(offset, x, littleEndian),
	read: ({data, offset}) => data.getInt32(offset, littleEndian),
})

export const f32 = asComponent<number>({
	version: "bb09fe9a6b36f6f2b843476eece5e7ec",
	size: 4,
	write: ({data, offset}, x) => data.setFloat32(offset, x, littleEndian),
	read: ({data, offset}) => data.getFloat32(offset, littleEndian),
})

export const f64 = asComponent<number>({
	version: "3d653af09f52a55420b43ad32f12e623",
	size: 8,
	write: ({data, offset}, x) => data.setFloat64(offset, x, littleEndian),
	read: ({data, offset}) => data.getFloat64(offset, littleEndian),
})

export const bigu64 = asComponent<bigint>({
	version: "2cbcd33de0587c1a090d7c7b4b2f2e49",
	size: 8,
	write: ({data, offset}, x) => data.setBigUint64(offset, x, littleEndian),
	read: ({data, offset}) => data.getBigUint64(offset, littleEndian),
})

export const bigi64 = asComponent<bigint>({
	version: "17ec0a6a54a6cfa6aae87b8bfbcaef1f",
	size: 8,
	write: ({data, offset}, x) => data.setBigInt64(offset, x, littleEndian),
	read: ({data, offset}) => data.getBigInt64(offset, littleEndian),
})

export const vec2 = tuple(f32, f32)
export const vec3 = tuple(f32, f32, f32)
export const vec4 = tuple(f32, f32, f32, f32)

export const dvec2 = tuple(f64, f64)
export const dvec3 = tuple(f64, f64, f64)
export const dvec4 = tuple(f64, f64, f64, f64)

export const bytes = ({
		copy = true,
		version = "764108dd23a178f50721e5d0aae20492",
	}: {
		copy?: boolean
		version?: string
	} = {}) =>
	asComponent<Uint8Array>({
		version,
		encode: value => copy ? new Uint8Array(value) : value,
		decode: bytes => copy ? new Uint8Array(bytes) : bytes,
	})

export const json = (() => {
	const textEncoder = new TextEncoder()
	const textDecoder = new TextDecoder()
	return <X extends Json = Json>({
			version = "70ff6e2383fafeb83e54350349ab2818",
		}: {
			version?: string
		} = {}) => asComponent<X>({
		version,
		encode: value => textEncoder.encode(JSON.stringify(value)),
		decode: bytes => JSON.parse(textDecoder.decode(bytes)),
	})
})()

