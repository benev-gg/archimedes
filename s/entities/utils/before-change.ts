
import {subby, Subby} from "@e280/stz"
import {EntityId} from "../types.js"
import {Code} from "../store/types.js"

export type OnBeforeChange = Subby<[id: EntityId, code?: Code]>

export const makeOnBeforeChange = (): OnBeforeChange => subby()

