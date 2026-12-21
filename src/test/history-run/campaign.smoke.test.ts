import { describe, expect, it } from "vitest"
import { CAMPAIGN } from "@/model/history/record/campaign"
import type {
	ArmyFrame,
	CampaignGeometry,
} from "@/model/history/record/campaign/types"
import type { BattleParticipant, WarRecord } from "@/model/history/record/types"
import type { WorldFrame } from "@/model/history/world-frame/types"

const DAY = 86_400_000
const RADIUS = 6371
const STEP = 300 / RADIUS

const geometry: CampaignGeometry = {
	xyz: new Float32Array(
		[0, 1, 2, 3].flatMap((i) => [Math.cos(i * STEP), Math.sin(i * STEP), 0]),
	),
	adjOffset: new Int32Array([0, 1, 3, 5, 6]),
	adjList: new Int32Array([1, 0, 2, 1, 3, 2]),
	planetRadiusKm: RADIUS,
}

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
			simulated: { kind: "open" },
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
	return CAMPAIGN.armiesAt({ wars, frame, timeMs: frame.timeMs, geometry })
}

function near(army: ArmyFrame, province: number): void {
	for (let axis = 0; axis < 3; axis++)
		expect(army.position[axis]).toBeCloseTo(
			geometry.xyz[province * 3 + axis],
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
