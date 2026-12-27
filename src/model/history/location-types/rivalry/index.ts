import type {
	BorderRivals,
	BorderRivalsParams,
	Rivalry,
	RivalryOfParams,
} from "@/model/history/location-types/rivalry/types"
import type { NationFrame, WorldFrame } from "@/model/history/world-frame/types"

function crown(nation: NationFrame): number {
	const { overlord, unionJuniorPartner } = nation.relations
	return overlord >= 0
		? overlord
		: unionJuniorPartner >= 0
			? unionJuniorPartner
			: nation.id
}

function reader(frame: WorldFrame): ({ a, b }: RivalryOfParams) => Rivalry {
	const known = new Map<string, Rivalry>()
	const read = ({ a, b }: RivalryOfParams): Rivalry => {
		const fighting = frame.wars.some(
			({ attackers, defenders }) =>
				(attackers.includes(a) && defenders.includes(b)) ||
				(attackers.includes(b) && defenders.includes(a)),
		)
		if (fighting) return "war"
		const first = frame.nations.get(a)
		const second = frame.nations.get(b)
		if (!first || !second) return "rival"
		return crown(first) === crown(second) ||
			first.relations.allies.includes(b) ||
			first.relations.guarantees.includes(b) ||
			second.relations.guarantees.includes(a)
			? "friendly"
			: "rival"
	}
	return ({ a, b }) => {
		const key = a < b ? `${a}:${b}` : `${b}:${a}`
		const found = known.get(key)
		if (found) return found
		const rivalry = read({ a, b })
		known.set(key, rivalry)
		return rivalry
	}
}

function borders({ frame, locations }: BorderRivalsParams): BorderRivals {
	const { count, adjOffset, adjList, locationProvince } = locations
	const rival = new Int32Array(count).fill(-1)
	const war = new Uint8Array(count)
	const rivalry = reader(frame)
	const nationOf = (location: number) =>
		frame.provinceNation[locationProvince[location]]
	for (let location = 0; location < count; location++) {
		const own = nationOf(location)
		if (own < 0) continue
		for (let i = adjOffset[location]; i < adjOffset[location + 1]; i++) {
			const other = nationOf(adjList[i])
			if (other < 0 || other === own) continue
			const state = rivalry({ a: own, b: other })
			if (state === "friendly" || war[location]) continue
			if (state === "rival" && rival[location] >= 0) continue
			rival[location] = other
			war[location] = state === "war" ? 1 : 0
		}
	}
	return { rival, war }
}

export const LOCATION_RIVALRY = { borders }
