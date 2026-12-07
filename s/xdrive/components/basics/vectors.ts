
import {tuple} from "../helpers/tuple.js"
import {f32, f64} from "./primitives.js"

export const vec2 = tuple(f32, f32)
export const vec3 = tuple(f32, f32, f32)
export const vec4 = tuple(f32, f32, f32, f32)

export const dvec2 = tuple(f64, f64)
export const dvec3 = tuple(f64, f64, f64)
export const dvec4 = tuple(f64, f64, f64, f64)

