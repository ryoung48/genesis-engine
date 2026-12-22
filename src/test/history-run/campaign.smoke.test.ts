import { describe, expect, it } from "vitest"
import { CAMPAIGN } from "@/model/history/record/campaign"
import type {
	ArmyFrame,
	CampaignGeometry,
} from "@/model/history/record/campaign/types"
import type {
	Battle,
	BattleParticipant,
	RaidRecord,
	SimulatedBattle,
	WarRecord,
} from "@/model/history/record/types"
import type { WorldFrame } from "@/model/history/world-frame/types"

const DAY = 86_400_000
const RADIUS = 6371
const STEP = 300 / RADIUS

function line(
	params: Pick<
		CampaignGeometry,
		"adjOffset" | "adjList" | "landLink" | "seeds" | "ports" | "isLand"
	>,
): CampaignGeometry {
	const cells = [...params.isLand.keys()]
	const neighbors = cells.map((i) =>
		[i - 1, i + 1].filter((other) => cells.includes(other)),
	)
	return {
		...params,
		mesh: {
			r_xyz: new Float32Array(
				cells.flatMap((i) => [Math.cos(i * STEP), Math.sin(i * STEP), 0]),
			),
			adjOffset: new Int32Array(
				neighbors.reduce(
					(sums, list) => [...sums, sums.at(-1)! + list.length],
					[0],
				),
			),
			adjList: new Int32Array(neighbors.flat()),
		},
		planetRadiusKm: RADIUS,
		paths: new Map(),
	}
}

const geometry = line({
	adjOffset: new Int32Array([0, 1, 3, 5, 6]),
	adjList: new Int32Array([1, 0, 2, 1, 3, 2]),
	landLink: new Uint8Array(6).fill(1),
	seeds: new Int32Array([0, 1, 2, 3]),
	ports: new Int32Array(4).fill(-1),
	isLand: new Uint8Array(4).fill(1),
})

// Two provinces on either shore of a strait two cells wide.
const strait = line({
	adjOffset: new Int32Array([0, 1, 2]),
	adjList: new Int32Array([1, 0]),
	landLink: new Uint8Array(2),
	seeds: new Int32Array([0, 3]),
	ports: new Int32Array([1, 2]),
	isLand: new Uint8Array([1, 0, 0, 1]),
})

function side(
	nation: number,
	infantry: number,
	losses: number,
): BattleParticipant {
	return {
		countryId: nation,
		commander: null,
		infantry,
		cavalry: null,
		artillery: null,
		losses,
	}
}

const war = {
	id: 0,
	rebel: false,
	events: [
		{ timeMs: 0, nationId: 0, kind: "warStart", side: "attacker" },
		{ timeMs: 0, nationId: 3, kind: "warStart", side: "defender" },
	],
	navies: null,
	mobilization: [
		{ countryId: 0, troops: 1000, role: null },
		{ countryId: 3, troops: 800, role: null },
	],
	battles: [
		{
			timeMs: 60 * DAY,
			locationProvinceId: 2,
			attacker: side(0, 1000, 10),
			defender: side(3, 800, 37.5),
			attackerDeployed: 1000,
			defenderDeployed: 800,
			attackerWon: true,
			simulated: { kind: "open", naval: null, crossing: null },
		},
	],
	sieges: [
		{
			timeMs: 150 * DAY,
			province: 3,
			besieger: 0,
			defender: 3,
			besiegers: 900,
			garrisonTroops: 200,
			garrisonMilitia: 50,
			fieldTroops: 400,
			crossing: null,
			seaSupplied: false,
			besiegerShips: 0,
			beats: [
				{
					timeMs: 215 * DAY,
					beat: "assault",
					phase: 3,
					besiegerLosses: 50,
					garrisonLosses: 20,
				},
				{
					timeMs: 230 * DAY,
					beat: "relief",
					phase: 3,
					besiegerLosses: 10,
					garrisonLosses: 60,
				},
			],
			outcome: "stormed",
			endTimeMs: 270 * DAY,
		},
	],
} as unknown as WarRecord

function at(
	day: number,
	wars: WarRecord[] = [war],
	holders: number[] = [0, -1, -1, 3],
	controllers: number[] = holders,
): ArmyFrame[] {
	const frame = {
		timeMs: day * DAY,
		nations: new Map(),
		provinceTechLevel: new Float32Array(4).fill(3),
		provinceNation: new Int32Array(holders),
		provinceController: new Int32Array(controllers),
		wars: [{ id: 0, attackers: [0, 1], defenders: [3], rebels: [3] }],
	} as unknown as WorldFrame
	return CAMPAIGN.at({
		wars,
		raids: [],
		frame,
		timeMs: frame.timeMs,
		geometry,
	}).armies
}

function near(army: ArmyFrame, province: number): void {
	for (let axis = 0; axis < 3; axis++)
		expect(army.position[axis]).toBeCloseTo(
			geometry.mesh.r_xyz[province * 3 + axis],
			5,
		)
}

describe("campaign view", () => {
	it("rests at the capital, then marches to arrive on the day of battle", () => {
		const [attacker, defender] = at(10)
		expect(attacker.state).toBe("resting")
		expect(attacker.soldiers).toBe(1000)
		expect(defender.soldiers).toBe(800)
		near(attacker, 0)
		near(defender, 3)
		const [marching] = at(50)
		expect(marching.state).toBe("marching")
		near(marching, 1)
		expect(at(45)[1].state).toBe("resting")
		expect(at(55)[1].state).toBe("marching")
	})

	it("shows a battle with its losses for thirty days", () => {
		for (const day of [60, 70, 80]) {
			const [attacker, defender] = at(day)
			expect(attacker.state).toBe("fighting")
			expect(defender.state).toBe("fighting")
			expect(attacker.site).toBe(2)
			expect(attacker.losses).toBe(100)
			expect(defender.losses).toBe(300)
			expect(attacker.soldiers).toBe(900)
			expect(defender.soldiers).toBe(500)
			near(attacker, 2)
			near(defender, 2)
		}
		const [winner, loser] = at(90)
		expect(winner.state).toBe("resting")
		expect(winner.losses).toBe(0)
		near(winner, 2)
		near(loser, 3)
	})

	it("counts siege phases and shows an assault as a clash", () => {
		expect(at(145)[0].state).toBe("marching")
		const [besieger, garrison] = at(150)
		expect(besieger.state).toBe("besieging")
		expect(besieger.phase).toBe(1)
		expect(besieger.garrison).toBe(false)
		expect(garrison.garrison).toBe(true)
		expect(garrison.soldiers).toBe(200)
		expect(besieger.soldiers).toBe(900)
		expect(at(180)[0].phase).toBe(2)
		const [assaulting, holding] = at(215)
		expect(assaulting.state).toBe("fighting")
		expect(assaulting.phase).toBe(3)
		expect(assaulting.losses).toBe(50)
		expect(holding.losses).toBe(20)
		expect(assaulting.soldiers).toBe(850)
		expect(at(244)[0].state).toBe("fighting")
		const [after] = at(245)
		expect(after.state).toBe("besieging")
		expect(after.phase).toBe(4)
		const [taken] = at(280)
		expect(taken.state).toBe("resting")
		near(taken, 3)
	})

	it("draws the held side's field army off the site, apart from the garrison", () => {
		const [, garrison, field] = at(150)
		expect(garrison.garrison).toBe(true)
		expect(field.garrison).toBe(false)
		expect(field.state).toBe("resting")
		expect(field.side).toBe("defender")
		expect(field.soldiers).toBe(400)
		near(field, 2)
		const [, held, relieving] = at(235)
		expect(held.soldiers).toBe(180)
		expect(relieving.soldiers).toBe(340)
		expect(at(280)).toHaveLength(2)
	})

	it("skips an active war the record has no entry for yet", () => {
		expect(at(10, [])).toEqual([])
	})

	it("returns nothing for a war with no simulated engagements", () => {
		const earth = {
			...war,
			mobilization: [],
			sieges: [],
			battles: [{ ...war.battles[0], simulated: null }],
		} as unknown as WarRecord
		expect(at(60, [earth])).toEqual([])
	})

	it("marks rebels and rests an army without a capital on land it holds", () => {
		const [attacker, defender] = at(10)
		expect(attacker.rebel).toBe(false)
		expect(defender.rebel).toBe(true)
		near(defender, 3)
	})

	it("lists allies with mobilized troops on their side's army", () => {
		const allied = {
			...war,
			mobilization: [
				...war.mobilization,
				{ countryId: 1, troops: 500, role: null },
			],
		} as WarRecord
		const [attacker, defender] = at(10, [allied])
		expect(attacker.allies).toEqual([{ nation: 1, rebel: false }])
		expect(defender.allies).toEqual([])
		expect(at(10)[0].allies).toEqual([])
	})

	it("starts the occupier on land it holds and the owner next to it", () => {
		const [attacker, defender] = at(10, [war], [0, -1, 3, 3], [0, -1, 0, 3])
		near(attacker, 2)
		near(defender, 3)
	})

	it("leaves out an army that has no land and has not fought", () => {
		const armies = at(10, [war], [-1, -1, -1, -1])
		expect(armies).toEqual([])
	})
})

describe("fleets and crossings", () => {
	const SIMULATED: SimulatedBattle = {
		kind: "open",
		ambusher: "none",
		contributions: [],
		outcome: "normal",
		preBattleWinProbability: 0.5,
		powerShare: 0.5,
		topography: "",
		vegetation: "",
		naval: null,
		crossing: null,
	}
	const CROSSING = { embark: 0, landing: 1 }
	const base: Partial<WarRecord> = {
		id: 0,
		rebel: false,
		events: (["attacker", "defender"] as const).map((side, nationId) => ({
			timeMs: 0,
			date: 0,
			nationTag: "",
			comment: "",
			nationId,
			kind: "warStart",
			side,
		})),
		mobilization: [
			{ countryId: 0, troops: 1000, role: null },
			{ countryId: 1, troops: 800, role: null },
		],
		navies: {
			attacker: { ships: 20, port: 0 },
			defender: { ships: 10, port: 1 },
		},
		battles: [],
		sieges: [],
	}
	const landing: Battle = {
		name: "",
		comment: null,
		timeMs: 60 * DAY,
		locationProvinceId: 1,
		attacker: side(0, 400, 10),
		defender: side(1, 800, 25),
		attackerDeployed: 400,
		defenderDeployed: 800,
		attackerWon: false,
		simulated: { ...SIMULATED, crossing: CROSSING },
	}
	function convoy(through: boolean): Battle {
		return {
			...landing,
			attackerWon: through,
			simulated: {
				...SIMULATED,
				kind: "naval",
				naval: {
					waterBody: 0,
					attackerShips: 20,
					defenderShips: 10,
					attackerShipsLost: 5,
					defenderShipsLost: 2,
					crewDeaths: 100,
					convoy: { ...CROSSING, aboard: 400, drowned: 40, through },
				},
			},
		}
	}
	function crossing(day: number, change: object) {
		const frame = {
			timeMs: day * DAY,
			nations: new Map(),
			provinceTechLevel: new Float32Array(2).fill(3),
			provinceNation: new Int32Array([0, 1]),
			provinceController: new Int32Array([0, 1]),
			wars: [{ id: 0, attackers: [0], defenders: [1], rebels: [] }],
		} as unknown as WorldFrame
		const { armies, fleets } = CAMPAIGN.at({
			raids: [],
			wars: [{ ...base, ...change } as unknown as WarRecord],
			frame,
			timeMs: frame.timeMs,
			geometry: strait,
		})
		const by = (which: "attacker" | "defender") => ({
			army: armies.find((unit) => unit.side === which),
			fleet: fleets.find((unit) => unit.side === which),
		})
		return { attacker: by("attacker"), defender: by("defender") }
	}
	const cell = (index: number) => [
		...strait.mesh.r_xyz.subarray(index * 3, index * 3 + 3),
	]

	it("anchors both fleets in their harbours before anything happens", () => {
		const { attacker, defender } = crossing(5, { battles: [landing] })
		expect(attacker.fleet).toMatchObject({ state: "anchored", ships: 20 })
		expect(attacker.fleet?.position).toEqual(cell(1))
		expect(defender.fleet?.position).toEqual(cell(2))
	})

	it("carries an army over water on its fleet and back when it is beaten", () => {
		const seen = new Set<string>()
		for (let day = 30; day < 60; day += 0.5) {
			const { army, fleet } = crossing(day, { battles: [landing] }).attacker
			seen.add(army?.state ?? "")
			if (!army?.afloat) continue
			expect(army.soldiers).toBe(400)
			expect(fleet?.position).toEqual(army.position)
		}
		expect([...seen]).toEqual(["resting", "marching", "sailing"])
		expect(
			crossing(60, { battles: [landing] }).attacker.army?.position,
		).toEqual(cell(3))
		const after = crossing(95, { battles: [landing] }).attacker
		expect(after.army?.position).toEqual(cell(0))
		expect(after.fleet?.position).toEqual(cell(1))
	})

	it("shows a convoy caught at sea and turned back", () => {
		const caught = crossing(65, { battles: [convoy(false)] })
		expect(caught.attacker.fleet).toMatchObject({
			state: "fighting",
			role: "attacking",
			ships: 15,
			losses: 5,
		})
		expect(caught.defender.fleet).toMatchObject({
			state: "fighting",
			role: "defending",
			ships: 8,
			losses: 2,
		})
		expect(caught.attacker.army).toMatchObject({
			afloat: true,
			soldiers: 360,
			losses: 40,
			site: 1,
		})
		const after = crossing(95, { battles: [convoy(false)] })
		expect(after.attacker.army).toMatchObject({ afloat: false, soldiers: 360 })
		expect(after.attacker.army?.position).toEqual(cell(0))
	})

	it("lands a convoy that got through", () => {
		const battles = [convoy(true), { ...landing, timeMs: 65 * DAY }]
		expect(crossing(62, { battles }).attacker.army?.afloat).toBe(true)
		const ashore = crossing(65, { battles }).attacker.army
		expect(ashore).toMatchObject({ state: "fighting", afloat: false })
		expect(ashore?.position).toEqual(cell(3))
	})

	it("keeps a fleet off a blockaded port until the blockade is broken", () => {
		const siege = {
			timeMs: 40 * DAY,
			province: 1,
			besieger: 0,
			defender: 1,
			besiegers: 400,
			garrisonTroops: 100,
			garrisonMilitia: 0,
			fieldTroops: 0,
			crossing: CROSSING,
			seaSupplied: false,
			besiegerShips: 20,
			defenderShips: 0,
			beats: [
				{
					timeMs: 100 * DAY,
					beat: "blockade broken",
					outcome: "normal",
					effect: "supplied",
					won: true,
					besiegerLosses: 0,
					garrisonLosses: 0,
					besiegerShips: 20,
					defenderShips: 10,
					besiegerShipsLost: 6,
					defenderShipsLost: 1,
				},
			],
			outcome: "relieved",
			endTimeMs: 200 * DAY,
		}
		const closed = crossing(60, { sieges: [siege] }).attacker.fleet
		expect(closed).toMatchObject({ state: "blockading", site: 1, ships: 20 })
		expect(closed?.position).toEqual(cell(2))
		const broken = crossing(110, { sieges: [siege] })
		expect(broken.attacker.fleet).toMatchObject({
			state: "fighting",
			role: "defending",
			losses: 6,
		})
		expect(crossing(150, { sieges: [siege] }).attacker.fleet).toMatchObject({
			state: "anchored",
			ships: 14,
		})
	})

	it("ships a defender to a coast its realm cannot reach by land", () => {
		const abroad = { ...landing, locationProvinceId: 0 }
		const battles = [{ ...abroad, simulated: SIMULATED }]
		const positions = new Set<string>()
		for (let day = 30; day < 60; day += 0.5) {
			const { army, fleet } = crossing(day, { battles }).defender
			if (!army?.afloat) continue
			expect(fleet?.position).toEqual(army.position)
			positions.add(army.position.join())
		}
		expect(positions.size).toBeGreaterThan(2)
	})

	it("draws no fleet for a side without ships", () => {
		const navies = {
			attacker: { ships: 20, port: 0 },
			defender: { ships: 0, port: -1 },
		}
		expect(crossing(5, { navies }).defender.fleet).toBeUndefined()
	})
})

describe("raids", () => {
	const raid: RaidRecord = {
		timeMs: 100 * DAY,
		raiderId: 0,
		victimId: 3,
		provinceId: 2,
		originId: 1,
		ships: 0,
		success: false,
		loot: 0,
		raiderParty: 200,
		response: 500,
		raiderLosses: 80,
		victimLosses: 20,
	}

	function raidAt(
		day: number,
		over: Partial<RaidRecord> = {},
		map: CampaignGeometry = geometry,
	) {
		const holders = map === strait ? [0, 3] : [0, 0, 3, 3]
		const frame = {
			nations: new Map([[3, { capitalProvince: holders.length - 1 }]]),
			provinceTechLevel: new Float32Array(4).fill(3),
			provinceNation: new Int32Array(holders),
			provinceController: new Int32Array(holders),
			wars: [],
		} as unknown as WorldFrame
		return CAMPAIGN.at({
			wars: [],
			raids: [{ ...raid, ...over }],
			frame,
			timeMs: day * DAY,
			geometry: map,
		}).raids
	}

	it("brings raiders and the force against them from their own sides", () => {
		const [raiders, defenders] = raidAt(97)
		expect(raiders).toMatchObject({
			nation: 0,
			role: "attacking",
			state: "marching",
			soldiers: 200,
			site: -1,
		})
		expect(defenders).toMatchObject({
			nation: 3,
			role: "defending",
			state: "marching",
			soldiers: 500,
		})
		const angle = (unit: typeof raiders) =>
			Math.atan2(unit.position[1], unit.position[0]) / STEP
		expect(angle(raiders)).toBeGreaterThan(1)
		expect(angle(raiders)).toBeLessThan(2)
		expect(angle(defenders)).toBeGreaterThan(2)
		expect(angle(defenders)).toBeLessThan(3)
	})
	it("shows the clash for a month, then sends both home", () => {
		expect(raidAt(100)).toMatchObject([
			{ state: "fighting", site: 2, soldiers: 120, losses: 80 },
			{ state: "fighting", site: 2, soldiers: 480, losses: 20 },
		])
		expect(raidAt(133)).toMatchObject([
			{ state: "marching", site: -1, soldiers: 120, losses: 0 },
			{ state: "marching", site: -1, soldiers: 480, losses: 0 },
		])
		expect(raidAt(1)).toEqual([])
		expect(raidAt(200)).toEqual([])
	})
	it("carries raiders over water by ship and meets them where they land", () => {
		const over = { provinceId: 1, originId: 0, ships: 4 }
		expect(raidAt(100 - 7, over, strait)).toMatchObject([
			{ role: "attacking", state: "sailing", ships: 4 },
		])
		expect(raidAt(100, over, strait)).toMatchObject([
			{ role: "attacking", state: "fighting", ships: 0 },
			{ role: "defending", state: "fighting" },
		])
	})
})
