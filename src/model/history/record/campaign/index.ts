import type {
	AlliesParams,
	ArmiesAtParams,
	ArmyAlly,
	ArmyFrame,
	BackParams,
	CampaignGeometry,
	Engagement,
	EngagementsParams,
	Foothold,
	FootholdParams,
	GeometryParams,
	HomeParams,
	LeadParams,
	ProvinceVecParams,
	RestParams,
	SideParams,
	SiegeEngagementParams,
	SlerpParams,
	WarSide,
} from "@/model/history/record/campaign/types"
import type { BattleParticipant } from "@/model/history/record/types"
import { STATE_CLOCK } from "@/model/history/sim/engine/state/clock"
import { TECH_EFFECTS } from "@/model/history/sim/engine/tech-effects"
import { VEC3 } from "@/model/shared/math/vec3"
import type { Vec3 } from "@/model/shared/math/vec3/types"

const HOLD_MS = 30 * STATE_CLOCK.dayMs
const PHASE_MS = 30 * STATE_CLOCK.dayMs
const FALLEN = new Set(["surrendered", "starved out", "betrayed", "stormed"])

function other(side: WarSide): WarSide {
	return side === "attacker" ? "defender" : "attacker"
}

function geometry({ world, planetRadiusKm }: GeometryParams): CampaignGeometry {
	const provinces = world.provinces
	if (!provinces)
		return {
			xyz: new Float32Array(0),
			adjOffset: new Int32Array(1),
			adjList: new Int32Array(0),
			planetRadiusKm,
		}
	const xyz = new Float32Array(provinces.count * 3)
	for (let p = 0; p < provinces.count; p++) {
		const region = provinces.seeds[p]
		if (region < 0) continue
		const v = VEC3.unit(VEC3.at({ xyz: world.mesh.r_xyz, cell: region }))
		xyz.set(v, p * 3)
	}
	return {
		xyz,
		adjOffset: provinces.adjOffset,
		adjList: provinces.adjList,
		planetRadiusKm,
	}
}

function vec({ geometry: g, province }: ProvinceVecParams): Vec3 {
	return VEC3.at({ xyz: g.xyz, cell: province })
}

function slerp({ from, to, fraction }: SlerpParams): Vec3 {
	const angle = Math.acos(
		Math.max(-1, Math.min(1, VEC3.dot({ a: from, b: to }))),
	)
	if (angle < 1e-9) return to
	return VEC3.rotateAbout({
		p: from,
		axis: VEC3.unit(VEC3.cross({ a: from, b: to })),
		angle: angle * fraction,
	})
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
		soldiers,
		losses,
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
		if (battle.simulated === null || battle.simulated.kind === "naval") continue
		const initiative: WarSide =
			battle.attacker.countryId === attacker ? "attacker" : "defender"
		const held = other(initiative)
		const losses = { attacker: 0, defender: 0 }
		losses[initiative] = lost(battle.attacker)
		losses[held] = lost(battle.defender)
		const soldiers = { attacker: 0, defender: 0 }
		soldiers[initiative] = Math.max(
			0,
			(battle.attackerDeployed ?? 0) - losses[initiative],
		)
		soldiers[held] = Math.max(0, (battle.defenderDeployed ?? 0) - losses[held])
		list.push({
			kind: "battle",
			timeMs: battle.timeMs,
			endTimeMs: battle.timeMs,
			site: battle.locationProvinceId,
			initiative,
			winner: battle.attackerWon ? initiative : held,
			soldiers,
			losses,
			field: 0,
			clashes: [{ timeMs: battle.timeMs, losses }],
		})
	}
	for (const siege of war.sieges)
		list.push(siegeEngagement({ siege, attacker, timeMs }))
	return list.sort((a, b) => a.timeMs - b.timeMs)
}

function rest({ engagement, side, capital, geometry: g }: RestParams): Vec3 {
	const site = vec({ geometry: g, province: engagement.site })
	if (engagement.winner === side || capital < 0) return site
	return back({ site: engagement.site, capital, geometry: g, leave: false })
}

function back({ site, capital, geometry: g, leave }: BackParams): Vec3 {
	const at = vec({ geometry: g, province: site })
	const home = capital >= 0 ? vec({ geometry: g, province: capital }) : at
	let best = at
	let bestDot = leave ? Number.NEGATIVE_INFINITY : VEC3.dot({ a: at, b: home })
	for (let i = g.adjOffset[site]; i < g.adjOffset[site + 1]; i++) {
		const candidate = vec({ geometry: g, province: g.adjList[i] })
		const d = VEC3.dot({ a: candidate, b: home })
		if (d > bestDot) {
			bestDot = d
			best = candidate
		}
	}
	return best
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
}: SideParams): ArmyFrame[] {
	const capital = home({ frame, nation })
	const techLevel = capital >= 0 ? frame.provinceTechLevel[capital] : 0
	const started =
		war.events.find((e) => e.kind === "warStart" && e.nationId === nation)
			?.timeMs ?? timeMs
	const index = list.findLastIndex((e) => e.timeMs <= timeMs)
	const current = index >= 0 ? list[index] : null
	const next = list[index + 1] ?? null
	const base = start >= 0 ? start : capital
	if (base < 0 && !current) return []
	const army: ArmyFrame = {
		warId: war.id,
		nation,
		side,
		state: "resting",
		role: "none",
		position: base >= 0 ? vec({ geometry: g, province: base }) : [1, 0, 0],
		soldiers:
			current?.soldiers[side] ??
			war.mobilization.find((m) => m.countryId === nation)?.troops ??
			0,
		site: -1,
		losses: 0,
		phase: 0,
		garrison: false,
		rebel,
		allies: backers,
	}
	let free = started
	if (current) {
		const site = vec({ geometry: g, province: current.site })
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
			if (!garrison || current.field < 1) return [besieging]
			return [
				besieging,
				{
					...army,
					position: back({
						site: current.site,
						capital,
						geometry: g,
						leave: true,
					}),
					soldiers: current.field,
				},
			]
		}
		if (current.kind === "battle" && clash)
			return [
				{
					...army,
					state: "fighting",
					role: side === current.initiative ? "attacking" : "defending",
					position: site,
					site: current.site,
					losses: clash.losses[side],
				},
			]
		army.position = rest({ engagement: current, side, capital, geometry: g })
		free =
			current.kind === "battle" ? current.timeMs + HOLD_MS : current.endTimeMs
	}
	if (!next) return [army]
	const to = vec({ geometry: g, province: next.site })
	const days = TECH_EFFECTS.marchDays({
		distanceKm: VEC3.greatCircleKm({
			a: army.position,
			b: to,
			radiusKm: g.planetRadiusKm,
		}),
		techLevel,
	})
	const depart = Math.max(free, next.timeMs - days * STATE_CLOCK.dayMs)
	if (timeMs < depart || next.timeMs <= depart) return [army]
	const from = army.position
	return [
		{
			...army,
			state: "marching",
			position: slerp({
				from,
				to,
				fraction: (timeMs - depart) / (next.timeMs - depart),
			}),
		},
	]
}

function armiesAt({
	wars,
	frame,
	timeMs,
	geometry: g,
}: ArmiesAtParams): ArmyFrame[] {
	const armies: ArmyFrame[] = []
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
			armies.push(...sides)
		}
	}
	return armies
}

export const CAMPAIGN = { armiesAt, geometry }
