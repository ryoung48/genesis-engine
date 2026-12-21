import { ACTOR_ROSTER } from "@/model/starreach/actors/roster"
import { TABLES } from "@/model/starreach/tables"
import { COLONY } from "@/model/starreach/colonies"
import { FEDERATIONS } from "@/model/starreach/diplomacy/federations"
import { RELATIONS } from "@/model/starreach/diplomacy/relations"
import { ECONOMY } from "@/model/starreach/economy"
import { RESOURCE_STOCK } from "@/model/starreach/economy/resources"
import { FOG } from "@/model/starreach/fog"
import { MARKET } from "@/model/starreach/market"
import { MODIFIERS } from "@/model/starreach/modifiers"
import type {
	ResourceQuery,
	BinParams,
	Badges,
	EmpireTable,
	LegendEntry,
	MapView,
	OwnerTableParams,
	RelationParams,
	ViewParams,
	ViewRef,
} from "@/model/starreach/views/types"

const NO_CATEGORY = -1
const NO_EMPIRE = -1
const BIN_COUNT = 5
const ORBITAL = 4
const SURFACE = 5
const TERRAFORM_FEATURE = "terraforming-candidate"
const RESOURCE_START = 6
const orbitalRows = TABLES.deposits().deposits.filter(
	(row) => row.station !== null,
)
const resources = [
	...new Set(orbitalRows.flatMap((row) => Object.keys(row.produces))),
].sort()
const UNSETTLED = RESOURCE_START + resources.length
const PRE_FTL = UNSETTLED + 1
const ENCLAVE = PRE_FTL + 1
const WORMHOLE = ENCLAVE + 1
const ARCHAEOLOGY = WORMHOLE + 1
const ANOMALY = ARCHAEOLOGY + 1
const TERRAFORM = ANOMALY + 1
const NEBULA = TERRAFORM + 1
const ARCHAEOLOGY_DONE = NEBULA + 1
const ANOMALY_DONE = ARCHAEOLOGY_DONE + 1
const BADGE_STRIDE = ANOMALY_DONE + 1
const depositResources = new Map(
	orbitalRows.map((row) => [
		row.id,
		Object.entries(row.produces).map(([key, value]) => ({
			index: resources.indexOf(key),
			value,
		})),
	]),
)
const MAX_BADGE = 255
const OTHER_PACTS = [
	"nap",
	"research",
	"commercial",
	"migration",
	"guarantee",
	"embassy",
] as const

const DIPLOMACY_LEGEND: readonly LegendEntry[] = [
	{ key: "self", label: "Self", empire: NO_EMPIRE },
	{ key: "federation", label: "Federation member", empire: NO_EMPIRE },
	{ key: "ally", label: "Ally or defensive pact", empire: NO_EMPIRE },
	{ key: "subject", label: "Subject or overlord", empire: NO_EMPIRE },
	{ key: "pact", label: "Other pact", empire: NO_EMPIRE },
	{ key: "neutral", label: "Neutral", empire: NO_EMPIRE },
	{ key: "rival", label: "Rival", empire: NO_EMPIRE },
	{ key: "war", label: "At war", empire: NO_EMPIRE },
]
const WAR_KEYS = [
	"enemy",
	"occupied-own",
	"occupied-enemy",
	"uninvolved",
] as const
const WAR_LABELS = [
	"Enemy side",
	"Occupied by own side",
	"Occupied by enemy",
	"Uninvolved",
] as const
const BIN_LABELS = [
	"Lowest fifth",
	"Low",
	"Middle",
	"High",
	"Highest fifth",
] as const

function viewerOf({ view }: ViewRef): number {
	return view.kind === "empire" ? view.empire : NO_EMPIRE
}

function empireCount({ state }: ViewRef): number {
	return state.stockpiles.length
}

function relationOf({ state, viewer, other }: RelationParams): number {
	if (other === viewer) return 0
	if (RELATIONS.atWar({ state, a: viewer, b: other })) return 7
	const mine = FEDERATIONS.of({ state, empire: viewer })
	if (mine !== undefined && mine.members.includes(other)) return 1
	if (
		state.subjects.some(
			(entry) =>
				(entry.overlord === viewer && entry.subject === other) ||
				(entry.overlord === other && entry.subject === viewer),
		)
	)
		return 3
	if (
		RELATIONS.holds({ state, kind: "defensive-pact", from: viewer, to: other })
	)
		return 2
	if (
		RELATIONS.holds({ state, kind: "rival", from: viewer, to: other }) ||
		RELATIONS.holds({ state, kind: "rival", from: other, to: viewer })
	)
		return 6
	if (
		OTHER_PACTS.some((kind) =>
			RELATIONS.holds({ state, kind, from: viewer, to: other }),
		)
	)
		return 4
	return 5
}

function byOwner({ systemOwner, table }: OwnerTableParams): Int32Array {
	return systemOwner.map((owner) => (owner < 0 ? NO_CATEGORY : table(owner)))
}

function ownership({ state, view }: ViewRef): MapView {
	return {
		mode: "ownership",
		categories: FOG.owners({ state, view }),
		legend: [],
		empireColored: true,
	}
}

function diplomacy({ state, view }: ViewRef): MapView {
	const viewer = viewerOf({ state, view })
	const owners = FOG.owners({ state, view })
	const table = Array.from(
		{ length: empireCount({ state, view }) },
		(_, other) => relationOf({ state, viewer, other }),
	)
	return {
		mode: "diplomacy",
		categories: byOwner({
			systemOwner: owners,
			table: (owner) => table[owner]!,
		}),
		legend: [...DIPLOMACY_LEGEND],
		empireColored: false,
	}
}

function warSides({
	state,
	viewer,
}: EmpireTable): Map<number, "own" | "enemy"> {
	const sides = new Map<number, "own" | "enemy">()
	for (const war of state.wars.active) {
		const mine = war.participants.find((entry) => entry.empire === viewer)
		if (mine === undefined) continue
		for (const entry of war.participants)
			sides.set(entry.empire, entry.side === mine.side ? "own" : "enemy")
	}
	sides.set(viewer, "own")
	return sides
}

function wars({ state, view }: ViewRef): MapView {
	const viewer = viewerOf({ state, view })
	const sides = warSides({ state, viewer })
	const owners = FOG.owners({ state, view })
	const categories = owners.map((owner) => {
		if (owner < 0) return NO_CATEGORY
		const side = sides.get(owner)
		return side === "own" ? 0 : side === "enemy" ? 1 : 4
	})
	for (const colony of state.colonies) {
		if (
			colony.occupier === COLONY.NO_OCCUPIER ||
			owners[colony.system] === NO_CATEGORY
		)
			continue
		const side = sides.get(colony.occupier)
		if (side === "own") categories[colony.system] = 2
		else if (side === "enemy" && categories[colony.system] !== 2)
			categories[colony.system] = 3
	}
	const legend: LegendEntry[] = [
		{ key: "own", label: "Own side", empire: viewer },
	]
	WAR_KEYS.forEach((key, index) =>
		legend.push({ key, label: WAR_LABELS[index]!, empire: NO_EMPIRE }),
	)
	return { mode: "wars", categories, legend, empireColored: false }
}

function federations({ state, view }: ViewRef): MapView {
	const owners = FOG.owners({ state, view })
	const president = new Map<number, number>()
	for (const federation of state.federations.list)
		for (const member of federation.members)
			president.set(member, federation.president)
	return {
		mode: "federations",
		categories: byOwner({
			systemOwner: owners,
			table: (owner) => president.get(owner) ?? NO_CATEGORY,
		}),
		legend: [],
		empireColored: true,
	}
}

function systemOutput({ state }: ViewRef): number[] {
	const output = new Array<number>(state.galaxy.systemCount).fill(0)
	MODIFIERS.frozen(() => {
		for (const colony of state.colonies) {
			if (colony.occupier !== COLONY.NO_OCCUPIER) continue
			const flows = RESOURCE_STOCK.zero()
			ECONOMY.colonyFlows({
				state,
				colony,
				flows,
				kind: state.empireTypes[colony.empire]!.kind,
			})
			for (const [resource, amount] of Object.entries(flows))
				if (amount > 0)
					output[colony.system]! += amount * MARKET.basePrice({ resource })
		}
	})
	return output
}

function bins({ values, owned }: BinParams): Int32Array {
	const order = values
		.map((_, system) => system)
		.filter((system) => owned[system])
		.sort((a, b) => values[a]! - values[b]! || a - b)
	const result = new Int32Array(values.length).fill(NO_CATEGORY)
	order.forEach(
		(system, rank) =>
			(result[system] = Math.floor((rank * BIN_COUNT) / order.length)),
	)
	return result
}

function economy({ state, view }: ViewRef): MapView {
	const owners = FOG.owners({ state, view })
	const categories = bins({
		values: systemOutput({ state, view }),
		owned: Array.from(owners, (owner) => owner >= 0),
	})
	const legend = BIN_LABELS.map((label, index) => ({
		key: `bin-${index}`,
		label,
		empire: NO_EMPIRE,
	}))
	return { mode: "economy", categories, legend, empireColored: false }
}

function of({ state, view, mode }: ViewParams): MapView {
	if (mode === "economy") return economy({ state, view })
	if (mode === "federations") return federations({ state, view })
	if (viewerOf({ state, view }) === NO_EMPIRE) return ownership({ state, view })
	if (mode === "diplomacy") return diplomacy({ state, view })
	if (mode === "wars") return wars({ state, view })
	return ownership({ state, view })
}

function badges({ state, view }: ViewRef): Badges {
	const { systemCount } = state.galaxy
	const seen = FOG.surveyed({ state, view })
	const data = new Float32Array(systemCount * BADGE_STRIDE)
	for (const chain of state.events.chains) {
		if (!seen[chain.system] || (view.kind === "empire" && chain.empire !== view.empire)) continue
		const base = chain.system * BADGE_STRIDE
		if (chain.kind === "archaeology") data[base + ARCHAEOLOGY]!++
		if (chain.kind === "anomaly") data[base + ANOMALY]!++
	}
	const finished = new Set<number>()
	for (const record of state.events.records) {
		if (record.kind !== "archaeology" && record.kind !== "anomaly") continue
		if (!seen[record.system] || (view.kind === "empire" && record.empire !== view.empire)) continue
		const key = record.body * 2 + (record.kind === "anomaly" ? 1 : 0)
		if (finished.has(key)) continue
		finished.add(key)
		data[record.system * BADGE_STRIDE + (record.kind === "anomaly" ? ANOMALY_DONE : ARCHAEOLOGY_DONE)]!++
	}
	const settled = new Set(state.colonies.map((colony) => colony.body))
	const natives = new Set(state.actors.primitives.filter((entry) => entry.kind === "pre-ftl" && entry.status === "native").map((entry) => entry.body))
	const enclaves = new Set(ACTOR_ROSTER.ofKind({ state, kind: "enclave" })
		.filter(({ empire }) => !state.wars.eliminated.includes(empire)).map(({ empire }) => empire))
	const stations = new Set([...enclaves].map((empire) => state.galaxy.homes[empire]!))
	for (const link of state.actors.bypasses) {
		if (link.kind !== "wormhole" && link.kind !== "entropy") continue
		for (const system of [link.a, link.b]) if (seen[system]) data[system * BADGE_STRIDE + WORMHOLE] = 1
	}
	for (const colony of state.colonies) {
		if (seen[colony.system] !== 1) continue
		const base = colony.system * BADGE_STRIDE
		if (!natives.has(colony.body)) data[base] = Math.min(MAX_BADGE, data[base]! + 1)
		if (colony.occupier !== COLONY.NO_OCCUPIER) data[base + 2] = 1
	}
	const { deposits } = state.worlds.deposits
	for (let system = 0; system < systemCount; system++) {
		if (seen[system] !== 1) continue
		const base = system * BADGE_STRIDE
		if (stations.has(system) || enclaves.has(state.galaxy.systemOwner[system]!)) data[base + ENCLAVE] = 1
		data[base + NEBULA] = state.worlds.systems.inNebula[system]!
		const first = state.worlds.systems.firstBody[system]!
		for (
			let body = first;
			body < first + state.worlds.systems.bodyCount[system]!;
			body++
		) {
			if (state.worlds.features.features[body]?.some((feature) => feature.endsWith(TERRAFORM_FEATURE))) data[base + TERRAFORM]!++
			if (natives.has(body)) data[base + PRE_FTL]!++
			else if (!settled.has(body) && TABLES.colonizable(state.worlds.bodies.classId[body]!)) data[base + UNSETTLED]!++
			for (const id of deposits[body] ?? []) {
				const indices = depositResources.get(id)
				const at = base + (indices ? ORBITAL : SURFACE)
				data[at] = Math.min(MAX_BADGE, data[at]! + 1)
				if (indices)
					for (const { index, value } of indices) {
						const slot = base + RESOURCE_START + index
						data[slot] = data[slot]! + value
					}
			}
		}
	}
	return { data }
}

function resourceAmount({ data, base, index }: ResourceQuery) {
	return data[base + RESOURCE_START + index]!
}

export const VIEWS = {
	UNSETTLED, PRE_FTL, ENCLAVE, WORMHOLE, ARCHAEOLOGY, ANOMALY, ARCHAEOLOGY_DONE, ANOMALY_DONE, TERRAFORM, TERRAFORM_FEATURE, NEBULA,
	ORBITAL,
	SURFACE,
	resources,
	resourceAmount,
	BADGE_STRIDE,
	BIN_COUNT,
	of,
	badges,
}
