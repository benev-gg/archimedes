
// TODO move to stz.

export function sortEntries(
		[a]: readonly [string, ...unknown[]],
		[b]: readonly [string, ...unknown[]],
	) {
	return a < b ? -1 : a > b ? 1 : 0
}

