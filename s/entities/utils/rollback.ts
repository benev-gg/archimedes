
import {Entities} from "../entities.js"
import {Entity, EntityId} from "../types.js"
import {OnBeforeChange} from "./before-change.js"

export function startRecordingRollback(
		entities: Entities<any>,
		onBeforeChange: OnBeforeChange,
		snapshot: (id: EntityId) => Partial<Entity<any>> | undefined,
	) {

	const oldies = new Map<EntityId, Partial<Entity<any>> | undefined>()

	const cancel = onBeforeChange(id => {
		if (!oldies.has(id))
			oldies.set(id, snapshot(id))
	})

	return {
		cancel,
		execute: () => {
			cancel()
			for (const [id, was] of oldies) {
				if (was === undefined) entities.delete(id)
				else entities.set(id, was)
			}
		},
	}
}

