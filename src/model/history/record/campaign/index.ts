import { FLEETS } from "@/model/history/record/campaign/fleets"
import type { FleetFrame } from "@/model/history/record/campaign/fleets/types"
import { MARCH } from "@/model/history/record/campaign/march"
import type {
	AboardParams,
	AlliesParams,
	ArmiesAtParams,
	ArmyAlly,
	ArmyFrame,
	BackParams,
	CampaignFrame,
	CampaignGeometry,
	Engagement,
	EngagementsParams,
	Foothold,
	FootholdParams,
	GeometryParams,
	HomeParams,
	LeadParams,
	RestParams,
	Schedule,
	ScheduleParams,
	SideArmies,
	SideParams,
	SiegeEngagementParams,
	Stand,
	WarSide,
} from "@/model/history/record/campaign/types"
import type { BattleParticipant } from "@/model/history/record/types"
import { STATE_CLOCK } from "@/model/history/sim/engine/state/clock"
import { VEC3 } from "@/model/shared/math/vec3"
import { PROVINCE_LINKS } from "@/model/society/province-links"

const HOLD_MS = 30 * STATE_CLOCK.dayMs
const PHASE_MS = 30 * STATE_CLOCK.dayMs
const FALLEN = new Set(["surrendered", "starved out", "betrayed", "stormed"])

function other(side: WarSide): WarSide {
	return side === "attacker" ? "defender" : "attacker"
}

function geometry({ world, planetRadiusKm }: GeometryParams): CampaignGeometry {
	const provinces = world.provinces
	return {
		adjOffset: provinces?.adjOffset ?? new Int32Array(1),
		adjList: provinces?.adjList ?? new Int32Array(0),
		landLink: provinces
			? PROVINCE_LINKS.byLand({
					provinces,
					regionAdjOffset: world.mesh.adjOffset,
					regionAdjList: world.mesh.adjList,
				})
			: new Uint8Array(0),
		seeds: provinces?.seeds ?? new Int32Array(0),
		ports: world.settlementPortRegions ?? new Int32Array(0),
		mesh: world.mesh,
		isLand: world.isLand,
		planetRadiusKm,
		paths: new Map(),
	}
}

function lead({ war, side }: LeadParams): number {
	return (
		war.events.find((e) => e.kind === "warStart" && e.side === side)
			?.nationId ?? -1
	)
}

function lost(participant: BattleParticipant): number {
	return ((participant.infantry ?? 0) * (participant.losses ?? 0)) / 100
}

function siegeEngagement({
	siege,
	attacker,
	timeMs,
}: SiegeEngagementParams): Engagement {
	const initiative: WarSide =
		siege.besieger === attacker ? "attacker" : "defender"
	const held = other(initiative)
	const losses = { attacker: 0, defender: 0 }
	let reliefLosses = 0
	const clashes = []
	for (const beat of siege.beats) {
		if (beat.timeMs > timeMs) break
		losses[initiative] += beat.besiegerLosses
		if (beat.beat === "relief") reliefLosses += beat.garrisonLosses
		else losses[held] += beat.garrisonLosses
		if (beat.beat === "sortie" || beat.beat === "assault") {
			const clash = { attacker: 0, defender: 0 }
			clash[initiative] = beat.besiegerLosses
			clash[held] = beat.garrisonLosses
			clashes.push({ timeMs: beat.timeMs, losses: clash })
		}
	}
	const soldiers = { attacker: 0, defender: 0 }
	soldiers[initiative] = Math.max(0, siege.besiegers - losses[initiative])
	soldiers[held] = Math.max(0, siege.garrisonTroops - losses[held])
	const ended = siege.endTimeMs !== null && siege.endTimeMs <= timeMs
	return {
		kind: "siege",
		timeMs: siege.timeMs,
		endTimeMs: ended ? (siege.endTimeMs as number) : Number.POSITIVE_INFINITY,
		site: siege.province,
		initiative,
		winner: !ended
			? null
			: siege.outcome !== null && FALLEN.has(siege.outcome)
				? initiative
				: held,
		brought: {
			attacker: soldiers.attacker + losses.attacker,
			defender: soldiers.defender + losses.defender,
		},
		soldiers,
		losses,
		crossing: siege.crossing,
		field: Math.max(0, siege.fieldTroops - reliefLosses),
		clashes,
	}
}

function engagements({
	war,
	attacker,
	timeMs,
}: EngagementsParams): Engagement[] {
	const list: Engagement[] = []
	for (const battle of war.battles) {
		if (battle.simulated === null) continue
		const convoy = battle.simulated.naval?.convoy ?? null
		if (battle.simulated.naval !== null && convoy === null) continue
		const initiative: WarSide =
			battle.attacker.countryId === attacker ? "attacker" : "defender"
		const held = other(initiative)
		const losses = { attacker: 0, defender: 0 }
		const brought = { attacker: 0, defender: 0 }
		if (convoy) {
			losses[initiative] = convoy.drowned
			brought[initiative] = convoy.aboard
			const soldiers = { attacker: 0, defender: 0 }
			soldiers[initiative] = Math.max(0, convoy.aboard - convoy.drowned)
			list.push({
				kind: "convoy",
				timeMs: battle.timeMs,
				endTimeMs: battle.timeMs,
				site: convoy.landing,
				initiative,
				winner: convoy.through ? initiative : held,
				brought,
				soldiers,
				losses,
				crossing: convoy,
				field: 0,
				clashes: [{ timeMs: battle.timeMs, losses }],
			})
			continue
		}
		losses[initiative] = lost(battle.attacker)
		losses[held] = lost(battle.defender)
		brought[initiative] = battle.attackerDeployed ?? 0
		brought[held] = battle.defenderDeployed ?? 0
		const soldiers = {
			attacker: Math.max(0, brought.attacker - losses.attacker),
			defender: Math.max(0, brought.defender - losses.defender),
		}
		list.push({
			kind: "battle",
			timeMs: battle.timeMs,
			endTimeMs: battle.timeMs,
			site: battle.locationProvinceId,
			initiative,
			winner: battle.attackerWon ? initiative : held,
			brought,
			soldiers,
			losses,
			crossing: battle.simulated.crossing,
			field: 0,
			clashes: [{ timeMs: battle.timeMs, losses }],
		})
	}
	for (const siege of war.sieges)
		list.push(siegeEngagement({ siege, attacker, timeMs }))
	return list.sort((a, b) => a.timeMs - b.timeMs)
}

function rest({ engagement, side, capital, geometry: g }: RestParams): Stand {
	const { site, winner, initiative, crossing, kind } = engagement
	if (winner === side) return { province: site, aboard: kind === "convoy" }
	if (crossing && side === initiative)
		return { province: crossing.embark, aboard: false }
	return {
		province:
			capital < 0 ? site : back({ site, capital, geometry: g, leave: false }),
		aboard: false,
	}
}

function back({ site, capital, geometry: g, leave }: BackParams): number {
	const vec = (province: number) =>
		VEC3.at({ xyz: g.mesh.r_xyz, cell: g.seeds[province] })
	const at = vec(site)
	const home = capital >= 0 ? vec(capital) : at
	let best = site
	let bestDot = leave ? Number.NEGATIVE_INFINITY : VEC3.dot({ a: at, b: home })
	for (let i = g.adjOffset[site]; i < g.adjOffset[site + 1]; i++) {
		if (!g.landLink[i]) continue
		const d = VEC3.dot({ a: vec(g.adjList[i]), b: home })
		if (d > bestDot) {
			bestDot = d
			best = g.adjList[i]
		}
	}
	return best
}

// Leaves in time to arrive on the day of the engagement, or at once and in
// haste when that day is too near.
function schedule({
	stand,
	next,
	side,
	free,
	techLevel,
	geometry: g,
}: ScheduleParams): Schedule {
	const crossing = next.initiative === side ? next.crossing : null
	const march = MARCH.plan({
		geometry: g,
		from: stand.province,
		to: next.site,
		aboard: stand.aboard,
		crossing,
		offshore: next.kind === "convoy",
		techLevel,
	})
	const arriveMs = next.timeMs
	const departMs = Math.min(
		arriveMs,
		Math.max(free, arriveMs - march.days * STATE_CLOCK.dayMs),
	)
	const at = (day: number) =>
		departMs + (march.days > 0 ? (day / march.days) * (arriveMs - departMs) : 0)
	const sea = march.knots.findIndex((knot) => knot.afloat)
	const ashore = march.knots.findLast((knot) => knot.afloat)
	return {
		march,
		departMs,
		arriveMs,
		convoying:
			sea > 0 && ashore
				? {
						site: next.site,
						quay: march.knots[sea - 1].cell,
						embark: march.knots[sea].cell,
						landing: ashore.cell,
						boardMs: at(march.knots[sea - 1].day),
						landMs: at(ashore.day),
					}
				: null,
	}
}

function home({ frame, nation }: HomeParams): number {
	const capital = frame.nations.get(nation)?.capitalProvince ?? -1
	if (capital >= 0) return capital
	const held = frame.provinceController.indexOf(nation)
	return held >= 0 ? held : frame.provinceNation.indexOf(nation)
}

function allies({
	war,
	lead: leadNation,
	nations,
	rebels,
}: AlliesParams): ArmyAlly[] {
	const troops = (nation: number) =>
		war.mobilization.find((m) => m.countryId === nation)?.troops ?? 0
	return nations
		.filter((n) => n !== leadNation && troops(n) >= 1)
		.sort((a, b) => troops(b) - troops(a))
		.map((nation) => ({ nation, rebel: rebels.includes(nation) }))
}

function foothold({
	frame,
	occupiers,
	owners,
	geometry: g,
}: FootholdParams): Foothold | null {
	for (let held = 0; held < frame.provinceNation.length; held++) {
		if (
			!owners.includes(frame.provinceNation[held]) ||
			!occupiers.includes(frame.provinceController[held])
		)
			continue
		for (let i = g.adjOffset[held]; i < g.adjOffset[held + 1]; i++)
			if (owners.includes(frame.provinceController[g.adjList[i]]))
				return { held, facing: g.adjList[i] }
	}
	return null
}

function sideArmy({
	war,
	side,
	nation,
	rebel,
	allies: backers,
	start,
	engagements: list,
	frame,
	timeMs,
	geometry: g,
}: SideParams): SideArmies {
	const capital = home({ frame, nation })
	const techLevel = capital >= 0 ? frame.provinceTechLevel[capital] : 0
	const started =
		war.events.find((e) => e.kind === "warStart" && e.nationId === nation)
			?.timeMs ?? timeMs
	const fought = list.filter((e) => e.brought[side] >= 1)
	const index = fought.findLastIndex((e) => e.timeMs <= timeMs)
	const current = index >= 0 ? fought[index] : null
	const next = fought[index + 1] ?? null
	const base = start >= 0 ? start : capital
	if (base < 0 && !current) return { armies: [], convoying: null }
	const stand = current
		? rest({ engagement: current, side, capital, geometry: g })
		: { province: base, aboard: false }
	const place = (at: Stand) =>
		VEC3.at({
			xyz: g.mesh.r_xyz,
			cell: at.aboard
				? MARCH.harbour({ geometry: g, province: at.province })
				: MARCH.seat({ geometry: g, province: at.province }),
		})
	const army: ArmyFrame = {
		warId: war.id,
		nation,
		side,
		state: stand.aboard ? "sailing" : "resting",
		role: "none",
		position: place(stand),
		soldiers:
			current?.soldiers[side] ??
			war.mobilization.find((m) => m.countryId === nation)?.troops ??
			0,
		site: -1,
		losses: 0,
		phase: 0,
		garrison: false,
		afloat: stand.aboard,
		rebel,
		allies: backers,
	}
	let free = started
	if (current) {
		const site = place({ province: current.site, aboard: false })
		const clash = current.clashes.findLast(
			(c) => c.timeMs <= timeMs && timeMs < c.timeMs + HOLD_MS,
		)
		if (current.kind === "siege" && timeMs < current.endTimeMs) {
			const garrison = side !== current.initiative
			const besieging: ArmyFrame = {
				...army,
				state: clash ? "fighting" : "besieging",
				role: garrison ? "defending" : "attacking",
				position: site,
				site: current.site,
				losses: clash?.losses[side] ?? 0,
				phase: Math.floor((timeMs - current.timeMs) / PHASE_MS) + 1,
				garrison,
			}
			if (!garrison || current.field < 1)
				return { armies: [besieging], convoying: null }
			return {
				armies: [
					besieging,
					{
						...army,
						position: place({
							province: back({
								site: current.site,
								capital,
								geometry: g,
								leave: true,
							}),
							aboard: false,
						}),
						soldiers: current.field,
					},
				],
				convoying: null,
			}
		}
		if (current.kind === "battle" && clash)
			return {
				armies: [
					{
						...army,
						state: "fighting",
						role: side === current.initiative ? "attacking" : "defending",
						position: site,
						site: current.site,
						losses: clash.losses[side],
					},
				],
				convoying: null,
			}
		if (current.kind === "convoy" && clash) {
			return {
				armies: [
					{
						...army,
						state: "sailing",
						role: "attacking",
						afloat: true,
						position: place({ province: current.site, aboard: true }),
						site: current.site,
						losses: clash.losses[side],
					},
				],
				convoying: null,
			}
		}
		free =
			current.kind === "siege" ? current.endTimeMs : current.timeMs + HOLD_MS
	}
	if (!next) return { armies: [army], convoying: null }
	const { march, departMs, arriveMs, convoying } = schedule({
		stand,
		next,
		side,
		free,
		techLevel,
		geometry: g,
	})
	if (timeMs < departMs || arriveMs <= departMs)
		return { armies: [army], convoying }
	const { position, afloat } = MARCH.locate({
		geometry: g,
		march,
		day: (march.days * (timeMs - departMs)) / (arriveMs - departMs),
	})
	return {
		armies: [
			{
				...army,
				state: afloat ? "sailing" : "marching",
				soldiers: march.knots.some((knot) => knot.afloat)
					? next.brought[side]
					: army.soldiers,
				position,
				afloat,
			},
		],
		convoying,
	}
}

// An army at sea shares its fleet's battle off the coast it is bound for, and
// waits on the quay while its fleet is anywhere else.
function aboard({
	army,
	fleet,
	convoying,
	geometry: g,
}: AboardParams): ArmyFrame {
	if (!army.afloat || army.site >= 0 || !convoying) return army
	if (fleet?.state === "sailing") return army
	if (fleet?.state === "fighting" && fleet.site === convoying.site)
		return {
			...army,
			position: fleet.position,
			site: fleet.site,
			role: fleet.role,
		}
	return {
		...army,
		state: "resting",
		afloat: false,
		position: VEC3.at({ xyz: g.mesh.r_xyz, cell: convoying.quay }),
	}
}

function at({
	wars,
	frame,
	timeMs,
	geometry: g,
}: ArmiesAtParams): CampaignFrame {
	const armies: ArmyFrame[] = []
	const fleets: FleetFrame[] = []
	for (const { id, attackers, defenders, rebels } of frame.wars) {
		const war = wars[id]
		if (!war) continue
		const attacker = lead({ war, side: "attacker" })
		const defender = lead({ war, side: "defender" })
		if (attacker < 0 || defender < 0) continue
		const list = engagements({ war, attacker, timeMs })
		if (list.length === 0 && war.mobilization.length === 0) continue
		const fresh = !list.some((e) => e.timeMs <= timeMs)
		const advance = fresh
			? foothold({
					frame,
					occupiers: attackers,
					owners: defenders,
					geometry: g,
				})
			: null
		const counter =
			fresh && !advance
				? foothold({
						frame,
						occupiers: defenders,
						owners: attackers,
						geometry: g,
					})
				: null
		for (const [side, nation, nations, start] of [
			["attacker", attacker, attackers, advance?.held ?? counter?.facing ?? -1],
			["defender", defender, defenders, advance?.facing ?? counter?.held ?? -1],
		] as const) {
			const sides = sideArmy({
				war,
				side,
				nation,
				rebel: rebels.includes(nation),
				allies: allies({ war, lead: nation, nations, rebels }),
				start,
				engagements: list,
				frame,
				timeMs,
				geometry: g,
			})
			const [army, ...field] = sides.armies
			const fleet = FLEETS.at({
				war,
				attacker,
				side,
				nation,
				rebel: rebels.includes(nation),
				convoying: sides.convoying,
				army: army ?? null,
				techLevel: frame.provinceTechLevel[home({ frame, nation })] ?? 0,
				timeMs,
				geometry: g,
			})
			if (army)
				armies.push(
					aboard({ army, fleet, convoying: sides.convoying, geometry: g }),
				)
			armies.push(...field)
			if (fleet) fleets.push(fleet)
		}
	}
	return { armies, fleets }
}

export const CAMPAIGN = { at, geometry }
