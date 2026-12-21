import { OPINION } from "@/model/starreach/diplomacy/relations/opinion"
import { EMPIRE_TYPES } from "@/model/starreach/empire-types"
import { NOMAD_CONTRACT_SHARED } from "@/model/starreach/nomads/contracts/shared"
import { NOMAD_CARGO_EVENTS } from "@/model/starreach/nomads/contracts/events/cargo"
import { NOMAD_RARE_EVENTS } from "@/model/starreach/nomads/contracts/events/rare"
import { NOMAD_EVENT_SHARED } from "@/model/starreach/nomads/contracts/events/shared"
import type { ContractEventId, ContractEventParams, EligibleParams, PoolRow, RewardRow } from "@/model/starreach/nomads/contracts/events/types"
import type { ContractKind } from "@/model/starreach/nomads/types"
import { STATE } from "@/model/starreach/state"

const NOTHING_WEIGHT = 18 // events/nomads_events_1.txt:15926 random_list weight for no event
const RECENT_FACTOR = 10 // :15929 factor with recent_contract_event_check
const FIRE_WEIGHT = 2 // :15934
const RECENT_DAYS = 360 // :15963 set_timed_country_flag recent_contract_event_check
const COMMON_SHARE = 0.7 // :15953 on_contract_event_common weight 70 of 70 + 25 + 5; the rare pool (6015) and the unique pool (empty) are not built
const MODIFIER_DAYS = 360 // nomads.6060 and nomads.6065 add_modifier days
const GIVEBACK_INFLUENCE = 25 // nomads.6005.giveback, :16303, and nomads.6075.b
const SALE_TRADE = 500 // nomads.6075.a, :17206
const MIN_COMPLETED = 2 // nomads.6070 trigger contract_completed >= 2
const MIN_CONTACTS = 2 // nomads.6070 trigger count_country count >= 2
const TIMED = {
	granted: { key: "job-output:worker", value: 0.05 },
	denied: { key: "job-output:worker", value: -0.05 },
	mediation: [
		{ key: "unity-output", value: 0.05 },
		{ key: "building-speed", value: -0.05 },
	],
	reassigned: { key: "unity-output", value: -0.05 },
} // common/static_modifiers/25_static_modifiers_nomads.txt:1370-1389
const SCIENCE: readonly ContractKind[] = ["deep-scan", "build-waystation", "megastructure-support", "onboard-physics", "onboard-society", "onboard-engineering"] // category = science_contract: 02_contracts.txt:868, :2144, :1306 and OnboardResearchContract.txt:2
const WINDFALLS: RewardRow[] = [
	{ resource: "alloys", amount: 500, gestalt: true },
	{ resource: "consumer-goods", amount: 1000, gestalt: false },
	{ resource: "minerals", amount: 3000, gestalt: true },
	{ resource: "physics", amount: 1000, gestalt: true },
	{ resource: "society", amount: 1000, gestalt: true },
	{ resource: "engineering", amount: 1000, gestalt: true },
	{ resource: "alloys", amount: 2000, gestalt: true },
	{ resource: "consumer-goods", amount: 4000, gestalt: false },
	{ resource: "minerals", amount: 12000, gestalt: true },
	{ resource: "physics", amount: 4000, gestalt: true },
	{ resource: "society", amount: 4000, gestalt: true },
	{ resource: "engineering", amount: 4000, gestalt: true },
	{ resource: "lattice-crystals", amount: 500, gestalt: true },
	{ resource: "nebular-gas", amount: 500, gestalt: true },
	{ resource: "volatile-particulates", amount: 500, gestalt: true },
	{ resource: "void-ore", amount: 500, gestalt: true },
	{ resource: "nanites", amount: 500, gestalt: true },
	{ resource: "living-metal", amount: 500, gestalt: true },
	{ resource: "minor-artifacts", amount: 500, gestalt: true },
	{ resource: "dark-flux", amount: 500, gestalt: true },
] // nomads.6005 random_list and options, :15980-16300; Astral Threads is left out with the Astral Planes DLC
const RARE_SHARE = 0.25 // :15954 on_contract_event_rare weight 25 of 70 + 25 + 5; the unique pool is empty (00_on_actions.txt:6068-6073)
const RARE: readonly ContractEventId[] = ["nomads.6015"] // 00_on_actions.txt:6063-6067
const COMMON: readonly ContractEventId[] = ["nomads.6005", "nomads.6020", "nomads.6055", "nomads.6060", "nomads.6065", "nomads.6070", "nomads.6075"] // on_actions/00_on_actions.txt:6052-6061 without 6020

function eligible({ state, arkship, id }: EligibleParams): boolean {
	const { nomads } = state.actors
	if (nomads.events.fired[arkship.empire]?.includes(id)) return false
	if (id === "nomads.6020") return NOMAD_CARGO_EVENTS.eligible({ state, arkship })
	if (id === "nomads.6015") return NOMAD_RARE_EVENTS.eligible({ state, empire: arkship.empire })
	if (id === "nomads.6070") return (nomads.completed[arkship.empire] ?? 0) >= MIN_COMPLETED && NOMAD_EVENT_SHARED.strangers({ state, arkship }).length >= MIN_CONTACTS
	if (id === "nomads.6075") return nomads.contracts.some((entry) => entry.carrier === arkship.id && SCIENCE.includes(entry.kind))
	return true
}

function windfall({ state, contract, arkship }: ContractEventParams): void {
	const resources = state.stockpiles[arkship.empire]!.resources as Record<string, number>
	const gestalt = EMPIRE_TYPES.gestalt({ empireType: state.empireTypes[arkship.empire]! })
	const reward = NOMAD_EVENT_SHARED.pick({ state, rows: WINDFALLS.filter((row) => row.gestalt || !gestalt) })!
	const options = [
		() => {
			resources[reward.resource]! += reward.amount
		},
		() => {
			resources.influence! += GIVEBACK_INFLUENCE
			NOMAD_EVENT_SHARED.opinion({ state, contract, arkship, kind: "returned-find" })
		},
	]
	NOMAD_EVENT_SHARED.pick({ state, rows: options })!()
}

function inquiry({ state, contract, arkship }: ContractEventParams): void {
	const options = [
		() => {
			NOMAD_EVENT_SHARED.income({ state, arkship, resource: "society", tier: "tier1research" })
			NOMAD_EVENT_SHARED.opinion({ state, contract, arkship, kind: "positive" })
		},
		() => {
			NOMAD_EVENT_SHARED.income({ state, arkship, resource: "trade", tier: "tier1material" })
			NOMAD_EVENT_SHARED.opinion({ state, contract, arkship, kind: "negative" })
		},
		() => NOMAD_EVENT_SHARED.income({ state, arkship, resource: "unity", tier: "tier1unity" }),
	]
	NOMAD_EVENT_SHARED.pick({ state, rows: options })!()
}

function dispute({ state, contract, arkship }: ContractEventParams): void {
	const empire = arkship.empire
	const options = [
		() => {
			for (const entry of TIMED.mediation) NOMAD_EVENT_SHARED.timed({ state, empire, ...entry, days: MODIFIER_DAYS })
		},
		() => {
			NOMAD_EVENT_SHARED.timed({ state, empire, ...TIMED.reassigned, days: MODIFIER_DAYS })
			NOMAD_EVENT_SHARED.opinion({ state, contract, arkship, kind: "positive" })
		},
	]
	NOMAD_EVENT_SHARED.pick({ state, rows: options })!()
}

function downtime({ state, contract, arkship }: ContractEventParams): void {
	const empire = arkship.empire
	const options = [
		() => {
			state.actors.nomads.events.downtime[empire] = true
			NOMAD_EVENT_SHARED.timed({ state, empire, ...TIMED.granted, days: MODIFIER_DAYS })
			NOMAD_EVENT_SHARED.opinion({ state, contract, arkship, kind: "negative" })
		},
		() => {
			NOMAD_EVENT_SHARED.timed({ state, empire, ...TIMED.denied, days: MODIFIER_DAYS })
			NOMAD_EVENT_SHARED.opinion({ state, contract, arkship, kind: "positive" })
		},
	]
	NOMAD_EVENT_SHARED.pick({ state, rows: options })!()
}

function reputation({ state, contract, arkship }: ContractEventParams): void {
	const empire = arkship.empire
	const noticed = NOMAD_EVENT_SHARED.pick({ state, rows: NOMAD_EVENT_SHARED.strangers({ state, arkship }).filter((entry) => entry !== contract.issuer) })
	const options = [
		() => {
			if (noticed !== undefined) OPINION.add({ state, holder: noticed, target: empire, modifier: "unexpected-cargo-positive" })
		},
		() => NOMAD_EVENT_SHARED.income({ state, arkship, resource: "unity", tier: "tier1unity" }),
		() => NOMAD_EVENT_SHARED.opinion({ state, contract, arkship, kind: "positive" }),
	]
	NOMAD_EVENT_SHARED.pick({ state, rows: options })!()
}

function survey({ state, contract, arkship }: ContractEventParams): void {
	const empire = arkship.empire
	const resources = state.stockpiles[empire]!.resources
	const options = [
		() => {
			resources.trade += SALE_TRADE
		},
		() => {
			resources.influence += GIVEBACK_INFLUENCE
			NOMAD_EVENT_SHARED.opinion({ state, contract, arkship, kind: "positive" })
		},
		() => NOMAD_EVENT_SHARED.income({ state, arkship, resource: "physics", tier: "tier2research" }),
	]
	NOMAD_EVENT_SHARED.pick({ state, rows: options })!()
}

const HANDLERS: Record<ContractEventId, (params: ContractEventParams) => void> = {
	"nomads.6005": windfall,
	"nomads.6015": ({ state, contract, arkship }) => NOMAD_RARE_EVENTS.run({ state, contract, arkship }),
	"nomads.6020": (params) => NOMAD_CARGO_EVENTS.run(params),
	"nomads.6055": inquiry,
	"nomads.6060": dispute,
	"nomads.6065": downtime,
	"nomads.6070": reputation,
	"nomads.6075": survey,
}

function monthly({ state, contract, arkship, cancel }: ContractEventParams): void {
	const { events } = state.actors.nomads
	const { empire } = arkship
	const recent = (events.recent[empire] ?? -1) > state.day
	const rng = STATE.rng({ state })
	const nothing = NOTHING_WEIGHT * (recent ? RECENT_FACTOR : 1)
	const fires = rng.random() * (nothing + FIRE_WEIGHT) < FIRE_WEIGHT
	events.recent[empire] = state.day + RECENT_DAYS
	if (!fires) return
	const draw = rng.random()
	if (draw >= COMMON_SHARE + RARE_SHARE) return
	const pool = draw < COMMON_SHARE ? COMMON : RARE
	const rows: PoolRow[] = pool.filter((id) => eligible({ state, contract, arkship, cancel, id })).map((id) => ({ id, weight: 1 }))
	const row = NOMAD_CONTRACT_SHARED.weighted({ state, rows })
	if (row === undefined) return
	events.fired[empire] = [...(events.fired[empire] ?? []), row.id]
	HANDLERS[row.id]({ state, contract, arkship, cancel })
}

export const NOMAD_CONTRACT_EVENTS = { monthly, due: NOMAD_CARGO_EVENTS.due }
