
export type Id = string

/** @deprecate use Json from stz instead. */
export type Json =
	| null
	| boolean
	| number
	| string
	| Json[]
	| {[key: string]: Json}

