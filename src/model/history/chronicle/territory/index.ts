import { CHRONICLE_GOVERNMENT } from "@/model/history/chronicle/government"
import { CHRONICLE_LOG } from "@/model/history/chronicle/log"
import { CHRONICLE_REALMS } from "@/model/history/chronicle/realms"
import { STEERING } from "@/model/history/chronicle/steering"
import { CHRONICLE_SUBJECTS } from "@/model/history/chronicle/subjects"
import type {
	FoundParams,
	FoundRealmParams,
	OpenLandParams,
	PartitionParams,
	ReattachParams,
	SecedeParams,
	TerritoryParams,
} from "@/model/history/chronicle/territory/types"

const EXPANSION_YEARS = 10
const FORMATION_WEIGHT = 0.05
const FORMATION_PATIENCE_YEARS = 50
const FORMATION_LOG_WEIGHT = Math.log(FORMATION_WEIGHT)
const LIFESPAN_YEARS = 60
const MIN_BREAKUP_PROVINCES = 2
const MIN_PARTS = 2
const PART_SPREAD = 3

function found({ ctx, seat, provinces, colonizer }: FoundParams): number {
	const { chronicle } = ctx
	const realm = chronicle.state.realms.count
	CHRONICLE_LOG.atomic({
		chronicle,
		action: () => foundRealm({ ctx, seat, provinces, colonizer, realm }),
	})
	return realm
}

function foundRealm({
	ctx,
	seat,
	provinces,
	colonizer,
	realm,
}: FoundRealmParams): void {
	const { chronicle } = ctx
	CHRONICLE_LOG.record({
		chronicle,
		kind: "birth",
		a: realm,
		b: seat,
		c: CHRONICLE_GOVERNMENT.form({
			ctx,
			size: provinces.length,
			colony: false,
		}),
	})
	for (const province of provinces)
		CHRONICLE_LOG.record({
			chronicle,
			kind: "owner",
			a: province,
			b: chronicle.state.owner[province],
			c: realm,
		})
	CHRONICLE_SUBJECTS.settle({ ctx, realm, colonizer })
}

function openLand({ ctx }: OpenLandParams): void {
	const { chronicle, start } = ctx
	const { runtime, statehoodYear } = chronicle
	while (
		runtime.cursor < runtime.order.length &&
		statehoodYear[runtime.order[runtime.cursor]] <= start
	)
		runtime.open.push(runtime.order[runtime.cursor++])
}

function expand({ ctx }: TerritoryParams): void {
	const { chronicle, start, dt, targets } = ctx
	const { state, graph, runtime, statehoodYear } = chronicle
	const { realms } = state
	const chance = 1 - Math.exp(-dt / EXPANSION_YEARS)
	const { open } = runtime
	for (let i = open.length - 1; i >= 0; i--) {
		const province = open[i]
		if (state.owner[province] >= 0) {
			open[i] = open[open.length - 1]
			open.pop()
			continue
		}
		if (runtime.random() >= chance) continue
		const units = graph.units[province]
		const options: number[] = []
		for (
			let j = graph.adjOffset[province];
			j < graph.adjOffset[province + 1];
			j++
		) {
			const owner = state.owner[graph.adjList[j]]
			if (owner >= 0 && !options.includes(owner)) options.push(owner)
		}
		const exponents = options.map((realm) =>
			STEERING.exponent({
				delta: STEERING.delta({
					state,
					targets,
					changes: [
						{ before: realms.area[realm], after: realms.area[realm] + units },
					],
					realmDelta: 0,
				}),
			}),
		)
		const foundExponent =
			STEERING.exponent({
				delta: STEERING.delta({
					state,
					targets,
					changes: [{ before: 0, after: units }],
					realmDelta: 1,
				}),
			}) + (options.length === 0 ? 0 : FORMATION_LOG_WEIGHT)
		if (options.length === 0) {
			const patient = start - statehoodYear[province] > FORMATION_PATIENCE_YEARS
			if (patient || runtime.random() < Math.exp(Math.min(0, foundExponent)))
				found({ ctx, seat: province, provinces: [province], colonizer: -1 })
			continue
		}
		const top = Math.max(foundExponent, ...exponents)
		const weights = exponents.map((exponent) => Math.exp(exponent - top))
		const foundWeight = Math.exp(foundExponent - top)
		const pick =
			runtime.random() *
			(weights.reduce((total, weight) => total + weight, 0) + foundWeight)
		let cumulative = 0
		let chosen = -1
		for (let o = 0; o < options.length; o++) {
			cumulative += weights[o]
			if (pick < cumulative) {
				chosen = o
				break
			}
		}
		if (chosen >= 0)
			CHRONICLE_LOG.record({
				chronicle,
				kind: "owner",
				a: province,
				b: -1,
				c: options[chosen],
			})
		else found({ ctx, seat: province, provinces: [province], colonizer: -1 })
	}
}

function reattach({ ctx, realm, taker, original }: ReattachParams): void {
	const { chronicle } = ctx
	const { state, graph } = chronicle
	const kept = new Set(CHRONICLE_REALMS.members({ state, graph, realm }))
	for (const province of original)
		if (state.owner[province] === realm && !kept.has(province))
			CHRONICLE_LOG.record({
				chronicle,
				kind: "owner",
				a: province,
				b: realm,
				c: taker,
			})
}

function secede({ ctx, realm, members, colonizer }: SecedeParams): void {
	const { chronicle, targets } = ctx
	const { state, graph, runtime } = chronicle
	const { realms } = state
	const half = realms.area[realm] / 2
	const deficit = new Float64Array(STEERING.binCount)
	let deficitSum = 0
	for (let bin = 0; bin < STEERING.binCount; bin++) {
		deficit[bin] = Math.max(
			0,
			targets.shares[bin] - state.hist[bin] / state.ownedTotal,
		)
		if (STEERING.bins[bin].low < half) deficitSum += deficit[bin]
	}
	if (deficitSum <= 0) return
	let draw = runtime.random() * deficitSum
	let bin = 0
	for (let b = 0; b < STEERING.binCount; b++) {
		if (STEERING.bins[b].low >= half) continue
		draw -= deficit[b]
		bin = b
		if (draw <= 0) break
	}
	const { low, high } = STEERING.bins[bin]
	const want = Math.min(
		half,
		low + runtime.random() * (Math.min(high, half) - low),
	)
	const start = members[1 + Math.floor(runtime.random() * (members.length - 1))]
	const piece = [start]
	const inPiece = new Set(piece)
	let got = graph.units[start]
	for (let head = 0; head < piece.length && got < want; head++) {
		const p = piece[head]
		for (
			let j = graph.adjOffset[p];
			j < graph.adjOffset[p + 1] && got < want;
			j++
		) {
			const q = graph.adjList[j]
			if (
				state.owner[q] === realm &&
				q !== realms.seat[realm] &&
				!inPiece.has(q)
			) {
				inPiece.add(q)
				piece.push(q)
				got += graph.units[q]
			}
		}
	}
	const rest = [realms.seat[realm]]
	const seen = new Set(rest)
	for (let head = 0; head < rest.length; head++) {
		const p = rest[head]
		for (let j = graph.adjOffset[p]; j < graph.adjOffset[p + 1]; j++) {
			const q = graph.adjList[j]
			if (state.owner[q] === realm && !seen.has(q) && !inPiece.has(q)) {
				seen.add(q)
				rest.push(q)
			}
		}
	}
	for (const p of members)
		if (!seen.has(p) && !inPiece.has(p)) {
			inPiece.add(p)
			piece.push(p)
			got += graph.units[p]
		}
	const delta = STEERING.delta({
		state,
		targets,
		changes: [
			{ before: realms.area[realm], after: realms.area[realm] - got },
			{ before: 0, after: got },
		],
		realmDelta: 1,
	})
	if (!STEERING.accept({ delta, random: runtime.random })) return
	found({ ctx, seat: start, provinces: piece, colonizer })
}

function breakup({ ctx, realm, members, colonizer }: PartitionParams): void {
	const { chronicle, targets } = ctx
	const { state, graph, runtime } = chronicle
	const { realms } = state
	const parts = MIN_PARTS + Math.floor(runtime.random() * PART_SPREAD)
	const queue: number[] = [realms.seat[realm]]
	const label = new Map<number, number>([[realms.seat[realm], 0]])
	for (let s = 1; s < parts; s++) {
		const p = members[1 + Math.floor(runtime.random() * (members.length - 1))]
		if (label.has(p)) continue
		label.set(p, queue.length)
		queue.push(p)
	}
	const seeds = queue.length
	const partArea = new Float64Array(seeds)
	for (let head = 0; head < queue.length; head++) {
		const p = queue[head]
		const l = label.get(p) as number
		partArea[l] += graph.units[p]
		for (let j = graph.adjOffset[p]; j < graph.adjOffset[p + 1]; j++) {
			const q = graph.adjList[j]
			if (state.owner[q] === realm && !label.has(q)) {
				label.set(q, l)
				queue.push(q)
			}
		}
	}
	if (seeds < 2) return
	const changes = [{ before: realms.area[realm], after: partArea[0] }]
	for (let s = 1; s < seeds; s++)
		changes.push({ before: 0, after: partArea[s] })
	const delta = STEERING.delta({
		state,
		targets,
		changes,
		realmDelta: seeds - 1,
	})
	if (!STEERING.accept({ delta, random: runtime.random })) return
	const groups: number[][] = Array.from({ length: seeds }, (): number[] => [])
	for (const [province, l] of label) if (l !== 0) groups[l].push(province)
	CHRONICLE_LOG.atomic({
		chronicle,
		action: () => {
			for (let s = 1; s < seeds; s++)
				found({ ctx, seat: queue[s], provinces: groups[s], colonizer })
		},
	})
}

function lifespan({ ctx }: TerritoryParams): void {
	const { chronicle, dt } = ctx
	const { state, graph, runtime, config } = chronicle
	const { realms } = state
	const chance = 1 - Math.exp(-dt / LIFESPAN_YEARS)
	const count = realms.count
	for (let realm = 0; realm < count; realm++) {
		if (
			!realms.alive[realm] ||
			realms.provinces[realm] < MIN_BREAKUP_PROVINCES ||
			(realms.overlord[realm] >= 0 &&
				realms.tie[realm] !== CHRONICLE_REALMS.colonyTie) ||
			runtime.random() >= chance
		)
			continue
		const members = CHRONICLE_REALMS.members({ state, graph, realm })
		const colonizer =
			realms.tie[realm] === CHRONICLE_REALMS.colonyTie
				? realms.overlord[realm]
				: -1
		if (runtime.random() < config.secessionShare)
			secede({ ctx, realm, members, colonizer })
		else breakup({ ctx, realm, members, colonizer })
	}
}

export const CHRONICLE_TERRITORY = {
	found,
	openLand,
	expand,
	reattach,
	lifespan,
}
