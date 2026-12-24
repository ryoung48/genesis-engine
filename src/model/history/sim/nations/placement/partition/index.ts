import { PLACEMENT_FORAGER_LAND } from "@/model/history/sim/nations/placement/forager-land"
import { PLACEMENT_FRONTIER } from "@/model/history/sim/nations/placement/frontier"
import type {
	PartitionPiece,
	PartitionRealmsParams,
} from "@/model/history/sim/nations/placement/partition/types"

const TITLE_SLOTS = [1, 0]
const MIN_FRONTAGE = 1 / 3

function partitionRealms({
	provinces,
	titles,
	assignment,
	seeds,
	sizes,
	budgets,
	buckets,
	areaWeighted,
	maxNations,
	habitability,
	coastal,
	agrarian,
	leaderLevel,
}: PartitionRealmsParams) {
	const n = provinces.count
	const { adjOffset, adjList } = provinces
	const bucketOf = (size: number) => {
		for (let b = 0; b < buckets.length; b++) if (size >= buckets[b][0]) return b
		return buckets.length - 1
	}
	const measure = (province: number) =>
		areaWeighted ? (provinces.areaKm2?.[province] ?? 0) / 10000 : 1
	const foragerLand = PLACEMENT_FORAGER_LAND.track({
		provinces,
		agrarian,
		leaderLevel,
	})
	for (let p = 0; p < n; p++)
		if (assignment[p] >= 0)
			foragerLand.claim({ nation: assignment[p], provinces: [p] })
	const realmSizes = sizes.map(() => 0)
	for (let p = 0; p < n; p++)
		if (assignment[p] >= 0) realmSizes[assignment[p]] += measure(p)
	const realmLand = realmSizes.reduce((sum, size) => sum + size, 0)
	const heldTotal = budgets.reduce((sum, value) => sum + value, 0)
	const goal = budgets.map(
		(value) => (value * realmLand) / Math.max(1, heldTotal),
	)
	const land = budgets.map(() => 0)
	for (const size of realmSizes) if (size > 0) land[bucketOf(size)] += size
	const gainOf = (owner: number, piece: number) => {
		const change = new Map<number, number>()
		const add = (b: number, value: number) =>
			change.set(b, (change.get(b) ?? 0) + value)
		add(bucketOf(realmSizes[owner]), -realmSizes[owner])
		add(bucketOf(realmSizes[owner] - piece), realmSizes[owner] - piece)
		add(bucketOf(piece), piece)
		let before = 0
		let after = 0
		for (const [b, delta] of change) {
			before += Math.abs(land[b] - goal[b])
			after += Math.abs(land[b] + delta - goal[b])
		}
		return before - after
	}
	const connected = (members: Set<number>, start: number, owner: number) => {
		const seen = new Set([start])
		const queue = [start]
		while (queue.length > 0) {
			const p = queue.pop()!
			for (let j = adjOffset[p]; j < adjOffset[p + 1]; j++) {
				const q = adjList[j]
				if (seen.has(q) || assignment[q] !== owner || !members.has(q)) continue
				seen.add(q)
				queue.push(q)
			}
		}
		return seen.size
	}

	const remainder = (piece: Set<number>, start: number, owner: number) => {
		const seen = new Set([start])
		const queue = [start]
		while (queue.length > 0) {
			const p = queue.pop()!
			for (let j = adjOffset[p]; j < adjOffset[p + 1]; j++) {
				const q = adjList[j]
				if (seen.has(q) || assignment[q] !== owner || piece.has(q)) continue
				seen.add(q)
				queue.push(q)
			}
		}
		return seen.size
	}

	for (;;) {
		if (maxNations !== undefined && seeds.length >= maxNations) break
		const groups = new Map<number, number[]>()
		for (const slot of TITLE_SLOTS)
			for (let p = 0; p < n; p++) {
				const owner = assignment[p]
				const title = titles.regionOf[slot * n + p]
				if (owner < 0 || title < 0) continue
				const key = (slot * titles.count + title) * seeds.length + owner
				const list = groups.get(key)
				if (list) list.push(p)
				else groups.set(key, [p])
			}
		const pieces: PartitionPiece[] = []
		for (let p = 0; p < n; p++) if (assignment[p] >= 0) groups.set(-1 - p, [p])
		for (const members of groups.values()) {
			const owner = assignment[members[0]]
			if (members.length >= sizes[owner] || members.includes(seeds[owner]))
				continue
			const gain = gainOf(
				owner,
				members.reduce((sum, p) => sum + measure(p), 0),
			)
			if (gain > 0) pieces.push({ owner, members, gain })
		}
		const best = (members: number[]) =>
			members.reduce((top, p) => Math.max(top, habitability[p]), 0)
		pieces.sort((a, b) => b.gain - a.gain || best(b.members) - best(a.members))
		let cut = false
		for (const { owner, members } of pieces) {
			let capital = -1
			for (const p of members)
				if (
					PLACEMENT_FRONTIER.capitalEligible({ agrarian, province: p }) &&
					(capital < 0 || habitability[p] > habitability[capital])
				)
					capital = p
			if (capital < 0) continue
			const piece = new Set(members)
			if (connected(piece, capital, owner) !== members.length) continue
			let external = 0
			let outer = 0
			for (const p of members) {
				if (coastal[p]) {
					external++
					outer++
				}
				for (let j = adjOffset[p]; j < adjOffset[p + 1]; j++) {
					const q = adjList[j]
					if (piece.has(q) || provinces.desolate[q]) continue
					external++
					if (assignment[q] !== owner) outer++
				}
			}
			if (outer < MIN_FRONTAGE * external) continue
			if (
				remainder(piece, seeds[owner], owner) !==
				sizes[owner] - members.length
			)
				continue
			if (
				!foragerLand.fitsWithout({ nation: owner, provinces: members }) ||
				!foragerLand.fitsWith({ nation: seeds.length, provinces: members })
			)
				continue
			const nation = seeds.length
			foragerLand.release({ nation: owner, provinces: members })
			foragerLand.claim({ nation, provinces: members })
			const pieceSize = members.reduce((sum, p) => sum + measure(p), 0)
			land[bucketOf(realmSizes[owner])] -= realmSizes[owner]
			realmSizes[owner] -= pieceSize
			sizes[owner] -= members.length
			land[bucketOf(realmSizes[owner])] += realmSizes[owner]
			land[bucketOf(pieceSize)] += pieceSize
			seeds.push(capital)
			sizes.push(members.length)
			realmSizes.push(pieceSize)
			for (const p of members) assignment[p] = nation
			cut = true
			break
		}
		if (!cut) break
	}
}

export const PLACEMENT_PARTITION = { partitionRealms }
