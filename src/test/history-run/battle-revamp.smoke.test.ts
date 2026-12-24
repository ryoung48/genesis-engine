import { beforeAll, describe, expect, it, vi } from "vitest"
import { ECONOMY } from "@/model/history/sim/engine/economy"
import { BATTLE } from "@/model/history/sim/engine/events/battle"
import { CONQUEST } from "@/model/history/sim/engine/events/battle/conquest"
import { BATTLE_KIND } from "@/model/history/sim/engine/events/battle/kind"
import { HISTORY_RNG } from "@/model/history/sim/engine/history-rng"
import { MILITARY } from "@/model/history/sim/engine/military"
import { COALITION } from "@/model/history/sim/engine/military/coalition"
import { RECRUITMENT } from "@/model/history/sim/engine/military/recruitment"
import { ARMY_STRENGTH } from "@/model/history/sim/engine/military/strength"
import { STATE } from "@/model/history/sim/engine/state"
import { STATE_CLOCK } from "@/model/history/sim/engine/state/clock"
import type { HistoryState, War } from "@/model/history/sim/engine/state/types"
import { TECH_EFFECTS } from "@/model/history/sim/engine/tech-effects"
import { TERRAIN } from "@/model/history/sim/engine/terrain"
import type { SharedRng } from "@/model/shared/random/rng"
import { GOVERNMENT_CATALOG } from "@/model/society/government"
import { HISTORY_RUN } from "@/test/history-run"

let engine: HistoryState
let war: War
let armies: Float64Array
let rural: Float32Array

function isolated(p: number): boolean {
	return (
		!engine.desolate[p] &&
		STATE.isSovereign({ state: engine, p }) &&
		GOVERNMENT_CATALOG.familyOfIndex(engine.governmentType[p]) !== "tribal" &&
		MILITARY.armySize({ state: engine, nation: p }) > 0
	)
}

function borderOf({
	attacker,
	defender,
}: {
	attacker: number
	defender: number
}): number[] {
	const own = new Set(
		STATE.getNationProvinces({ state: engine, root: attacker }),
	)
	return STATE.getNationProvinces({ state: engine, root: defender }).filter(
		(p) =>
			STATE.getProvinceNeighbors({ state: engine, p }).some((nb) =>
				own.has(nb),
			),
	)
}

// Defender provinces beside this one, or none where its capital is among them.
function inlandOf({ p, defender }: { p: number; defender: number }): number[] {
	const held = new Set(
		STATE.getNationProvinces({ state: engine, root: defender }),
	)
	const beside = STATE.getProvinceNeighbors({ state: engine, p }).filter((nb) =>
		held.has(nb),
	)
	return p === defender || beside.includes(defender) ? [] : beside
}

// The front tests need a border the defender can fall back from and an attacker
// capital that does not touch it.
function hasFront(pair: { attacker: number; defender: number }): boolean {
	const border = borderOf(pair)
	const { attacker, defender } = pair
	return (
		border.some((p) => inlandOf({ p, defender }).length > 0) &&
		!STATE.getProvinceNeighbors({ state: engine, p: attacker }).some((p) =>
			border.includes(p),
		)
	)
}

function setup(): void {
	engine = HISTORY_RUN.createEngine({
		seed: 14963991,
		leaderLevel: 3.15,
		numPoints: 30000,
	}).engine
	for (const id of [...engine.activeWarIds])
		STATE.resolveWar({
			state: engine,
			war: engine.wars[id],
			transferred: [],
			receiver: engine.wars[id].attacker,
		})
	let attacker = -1
	let defender = -1
	for (let p = 0; p < engine.P && defender < 0; p++) {
		if (!isolated(p)) continue
		for (const nb of STATE.getNationNeighbors({ state: engine, nation: p }))
			if (isolated(nb) && hasFront({ attacker: p, defender: nb })) {
				attacker = p
				defender = nb
				break
			}
	}
	if (defender < 0) throw new Error("no isolated settled neighbors")
	for (const nation of [attacker, defender])
		for (const other of [...engine.relationColumns[nation]])
			STATE.setRelation({
				state: engine,
				a: nation,
				b: other,
				rel: STATE.rel.NONE,
			})
	war = STATE.createActiveWar({
		state: engine,
		attacker,
		defender,
		rng: HISTORY_RNG.createHistoryRng(1),
	})
	COALITION.refresh({ state: engine, war })
	war.frontTime = engine.time - STATE_CLOCK.yearMs
	armies = engine.armyCurrent.slice()
	rural = engine.popRuralCurrent.slice()
}

beforeAll(setup)

function reset({ attack, defend }: { attack: number; defend: number }): void {
	engine.armyCurrent.set(armies)
	engine.popRuralCurrent.set(rural)
	ECONOMY.invalidateRealm({
		state: engine,
		provinces: [war.attacker, war.defender],
	})
	engine.armyCurrent[war.attacker] = attack
	engine.armyCurrent[war.defender] = defend
	war.entry[war.attacker] = attack
	war.entry[war.defender] = defend
	engine.occupationCurrent.fill(-1)
	war.occupied.length = 0
	war.endTime = undefined
	engine.activeWarIds.add(war.idx)
}

function quality(nation: number): number {
	return RECRUITMENT.force({ state: engine, nation, soldiers: 1 })
}

function matched({ ratio }: { ratio: number }): number {
	reset({ attack: 0, defend: 1000 })
	const attack = (1000 * ratio * quality(war.defender)) / quality(war.attacker)
	engine.armyCurrent[war.attacker] = attack
	war.entry[war.attacker] = attack
	return attack
}

function sequenceRng(values: number[]): SharedRng {
	const rng = HISTORY_RNG.createHistoryRng(7)
	let i = 0
	rng.random = () => values[Math.min(i++, values.length - 1)]
	return rng
}

describe("battle tech level", () => {
	it.each([
		[3, 4],
		[6, 7],
	])("doubles a soldier's strength from TL %d to TL %d", (low, high) => {
		reset({ attack: 100, defend: 100 })
		const level = vi.spyOn(ECONOMY, "realmTechLevel")
		const at = (techLevel: number) => {
			level.mockReturnValue(techLevel)
			return RECRUITMENT.force({
				state: engine,
				nation: war.attacker,
				soldiers: 100,
			})
		}
		expect(at(high) / at(low)).toBeCloseTo(2, 9)
		level.mockRestore()
	})

	it("rises with every step of TL", () => {
		let previous = TECH_EFFECTS.battleQuality({ techLevel: 0 })
		expect(previous).toBe(1)
		for (let step = 1; step <= 156; step++) {
			const value = TECH_EFFECTS.battleQuality({ techLevel: step * 0.05 })
			expect(value).toBeGreaterThan(previous)
			previous = value
		}
	})

	it("gives the side one TL behind a one-in-nine share of the threat", () => {
		reset({ attack: 100, defend: 100 })
		const blend = (nation: number) =>
			ARMY_STRENGTH.of({
				soldiers: 100,
				share: RECRUITMENT.realmTargets({ state: engine, nation })
					.professionalShare,
			})
		const level = vi
			.spyOn(ECONOMY, "realmTechLevel")
			.mockImplementation(({ p }) => (p === war.attacker ? 4 : 3))
		const ahead = 2 * blend(war.attacker)
		const behind = blend(war.defender)
		expect(
			RECRUITMENT.strength({ state: engine, nation: war.attacker }) /
				RECRUITMENT.strength({ state: engine, nation: war.defender }),
		).toBeCloseTo(ahead / behind, 9)
		level.mockRestore()
	})
})

describe("battle odds", () => {
	it("weights soldiers by their realm's professional share while reporting soldier counts", () => {
		reset({ attack: 100, defend: 100 })
		const [attack, defend] = [war.attacker, war.defender].map((nation) => {
			const share = RECRUITMENT.realmTargets({
				state: engine,
				nation,
			}).professionalShare
			expect(share).toBeGreaterThan(0)
			expect(share).toBeLessThan(1)
			const blend = ARMY_STRENGTH.of({ soldiers: 100, share })
			expect(blend).toBeCloseTo(75 + 25 * share, 12)
			const force =
				blend *
				TECH_EFFECTS.battleQuality({
					techLevel: ECONOMY.realmTechLevel({ state: engine, p: nation }),
				})
			expect(RECRUITMENT.strength({ state: engine, nation })).toBe(force)
			return force
		})
		expect(attack).not.toBe(defend)
		const result = MILITARY.fight({
			state: engine,
			war,
			eventAttacker: war.attacker,
			site: -1,
			attackerMultiplier: 1,
			defenderMultiplier: 1,
			rng: HISTORY_RNG.createHistoryRng(101),
		})
		expect(result.attackerArmy).toBe(100)
		expect(result.defenderArmy).toBe(100)
		expect(result.preBattleWinProbability).toBeCloseTo(
			attack ** 3 / (attack ** 3 + defend ** 3),
			12,
		)
		expect(engine.armyCurrent[war.attacker]).toBeCloseTo(
			100 * (1 - result.attackerLossShare),
			9,
		)
		expect(engine.armyCurrent[war.defender]).toBeCloseTo(
			100 * (1 - result.defenderLossShare),
			9,
		)
	})

	it("never reduces the lead's own troops and gives allies diminishing returns beyond them", () => {
		reset({ attack: 1000, defend: 1000 })
		let ally = -1
		for (let p = 0; p < engine.P && ally < 0; p++)
			if (p !== war.attacker && p !== war.defender && isolated(p)) ally = p
		if (ally < 0) throw new Error("missing ally fixture")
		const limit = vi.spyOn(TECH_EFFECTS, "fieldArmyKnee").mockReturnValue(500)
		const fight = () =>
			MILITARY.fight({
				state: engine,
				war,
				eventAttacker: war.attacker,
				site: -1,
				attackerMultiplier: 1,
				defenderMultiplier: 1,
				rng: HISTORY_RNG.createHistoryRng(102),
			})
		try {
			const alone = fight()
			expect(alone.attackerArmy).toBe(1000)
			reset({ attack: 1000, defend: 1000 })
			engine.armyCurrent[ally] = 1000
			war.participants[ally] = "attacker"
			war.entry[ally] = 1000
			engine.warsByMember.set(ally, [war.idx])
			const allied = fight()
			expect(allied.attackerArmy).toBeCloseTo(1000 * Math.sqrt(2), 9)
			expect(allied.defenderArmy).toBe(1000)
		} finally {
			limit.mockRestore()
			delete war.participants[ally]
			delete war.entry[ally]
			engine.warsByMember.delete(ally)
		}
	})

	it("matches exponent-3 win probabilities analytically and empirically", () => {
		const rng = HISTORY_RNG.createHistoryRng(99)
		const expected: [number, number][] = [
			[0.5, 0.111],
			[1, 0.5],
			[1.5, 0.771],
			[2, 0.889],
		]
		for (const [ratio, probability] of expected) {
			let wins = 0
			const trials = 4000
			for (let t = 0; t < trials; t++) {
				const attack = matched({ ratio })
				const result = MILITARY.fight({
					state: engine,
					war,
					eventAttacker: war.attacker,
					site: -1,
					attackerMultiplier: 1,
					defenderMultiplier: 1,
					rng,
				})
				expect(result.attackerArmy).toBeCloseTo(attack, 6)
				expect(result.preBattleWinProbability).toBeCloseTo(probability, 3)
				if (result.attackerWon) wins++
			}
			expect(wins / trials).toBeCloseTo(probability, 1)
		}
	})

	it("applies the terrain defense to strength, not to troop counts", () => {
		const rng = HISTORY_RNG.createHistoryRng(3)
		reset({ attack: 3000, defend: 1200 })
		const strength =
			((3000 * quality(war.attacker)) / (1200 * quality(war.defender) * 1.3)) **
			3
		const result = MILITARY.fight({
			state: engine,
			war,
			eventAttacker: war.attacker,
			site: -1,
			attackerMultiplier: 1,
			defenderMultiplier: 1.3,
			rng,
		})
		expect(result.attackerArmy).toBeCloseTo(3000, 6)
		expect(result.defenderArmy).toBeCloseTo(1200, 6)
		expect(result.preBattleWinProbability).toBeCloseTo(
			strength / (1 + strength),
			9,
		)
	})

	it("splits outcomes by the realized margin", () => {
		const rng = HISTORY_RNG.createHistoryRng(11)
		let inconclusive = 0
		let decisive = 0
		const trials = 8000
		for (let t = 0; t < trials; t++) {
			matched({ ratio: 1 })
			const result = MILITARY.fight({
				state: engine,
				war,
				eventAttacker: war.attacker,
				site: -1,
				attackerMultiplier: 1,
				defenderMultiplier: 1,
				rng,
			})
			expect(result.loserShortfall).toBe(0)
			if (result.initialOutcome === "inconclusive") inconclusive++
			if (result.initialOutcome === "decisive") decisive++
		}
		expect(inconclusive / trials).toBeCloseTo(0.29, 1)
		expect(decisive / trials).toBeCloseTo(0.13, 1)
	})

	it("routs losers at the rate the rout curve predicts", () => {
		const rng = HISTORY_RNG.createHistoryRng(13)
		for (const ratio of [1, 4]) {
			let routs = 0
			let expected = 0
			const trials = 6000
			for (let t = 0; t < trials; t++) {
				matched({ ratio })
				const result = MILITARY.fight({
					state: engine,
					war,
					eventAttacker: war.attacker,
					site: -1,
					attackerMultiplier: 1,
					defenderMultiplier: 1,
					rng,
				})
				const balance = result.powerShare
				const loss = 0.2 * (result.attackerWon ? balance : 1 - balance) ** 1.5
				const margin = Math.abs(Math.log(balance / (1 - balance)))
				expected += 1 / (1 + Math.exp(-20 * (loss + 0.15 * margin - 0.4)))
				if (result.outcome === "rout") routs++
			}
			expect(Math.abs(routs - expected) / trials).toBeLessThan(0.015)
		}
	})

	it("uses one roll for winner and casualties and pursues the routed loser", () => {
		matched({ ratio: 1 })
		const held = MILITARY.fight({
			state: engine,
			war,
			eventAttacker: war.attacker,
			site: -1,
			attackerMultiplier: 1,
			defenderMultiplier: 1,
			rng: sequenceRng([0.55, 0.99]),
		})
		const balance = held.powerShare
		expect(held.outcome).toBe("inconclusive")
		expect(held.attackerWon).toBe(true)
		expect(held.attackerLossShare).toBeCloseTo(0.2 * (1 - balance) ** 1.5, 9)
		expect(held.defenderLossShare).toBeCloseTo(0.2 * balance ** 1.5, 9)

		matched({ ratio: 1 })
		const rng = sequenceRng([0.55, 0])
		rng.uniform = () => 0.1
		const routed = MILITARY.fight({
			state: engine,
			war,
			eventAttacker: war.attacker,
			site: -1,
			attackerMultiplier: 1,
			defenderMultiplier: 1,
			rng,
		})
		const base = 0.2 * routed.powerShare ** 1.5
		expect(routed.outcome).toBe("rout")
		expect(routed.initialOutcome).toBe("inconclusive")
		expect(routed.defenderLossShare).toBeCloseTo(base + 0.1 * (1 - base), 9)
	})

	it("lets the side with troops win uncontested without losses", () => {
		reset({ attack: 1000, defend: 0 })
		const result = MILITARY.fight({
			state: engine,
			war,
			eventAttacker: war.attacker,
			site: -1,
			attackerMultiplier: 1,
			defenderMultiplier: 1,
			rng: HISTORY_RNG.createHistoryRng(5),
		})
		expect(result.outcome).toBe("uncontested")
		expect(result.attackerWon).toBe(true)
		expect(result.attackerLossShare).toBe(0)
	})
})

describe("battle progress", () => {
	it("rolls to end an offensive after a defensive rout", () => {
		const kind = vi.spyOn(BATTLE_KIND, "choose").mockReturnValue({
			kind: "open",
			ambusher: "none",
		})
		const fight = vi.spyOn(MILITARY, "fight").mockReturnValue({
			outcome: "rout",
			initialOutcome: "decisive",
			attackerWon: false,
			preBattleWinProbability: 0.5,
			powerShare: 0.1,
			attackerArmy: 1000,
			defenderArmy: 1000,
			attackerDeployed: 1000,
			defenderDeployed: 1000,
			deployments: [],
			relations: [],
			roles: [],
			attackerLossShare: 0.2,
			defenderLossShare: 0.01,
			loserShortfall: 0,
		})
		const exhausted = vi.spyOn(MILITARY, "exhausted").mockReturnValue(false)
		for (const [roll, settled] of [
			[0.5, true],
			[0.9, false],
		] as const) {
			setup()
			const rng = HISTORY_RNG.createHistoryRng(7)
			rng.random = () => roll
			BATTLE.runBattle({
				state: engine,
				warIdx: war.idx,
				eventAttacker: war.attacker,
				rng,
			})
			expect(war.endTime !== undefined).toBe(settled)
			if (settled)
				expect(
					engine.events.find(
						(event) =>
							event.tag === "war ended" &&
							event.data.reason === "offensive repelled",
					),
				).toBeDefined()
		}
		fight.mockRestore()
		kind.mockRestore()
		exhausted.mockRestore()
	}, 120_000)

	function battleWith(values: number[]) {
		setup()
		matched({ ratio: 1 })
		engine.provinceTopography.fill(0)
		engine.provinceVegetation.fill(3)
		const kind = vi.spyOn(BATTLE_KIND, "choose").mockReturnValue({
			kind: "open",
			ambusher: "none",
		})
		const note = engine.events.length
		BATTLE.runBattle({
			state: engine,
			warIdx: war.idx,
			eventAttacker: war.attacker,
			rng: sequenceRng(values),
		})
		kind.mockRestore()
		const notes = engine.events.slice(note)
		return {
			battle: notes.find((n) => n.tag === "battle"),
			progressed:
				war.occupied.length > 0 ||
				notes.some(
					(n) =>
						n.tag === "war ended" &&
						((n.data.transferred as number[]).length > 0 ||
							n.data.outcome === "bought peace"),
				),
		}
	}

	it("blocks progress on an inconclusive battle unless the loser routs", () => {
		const held = battleWith([0.55, 0.99, 0.5])
		expect(held.battle?.data.result).toBe("inconclusive")
		expect(held.battle?.data.plunder).toBe(0)
		expect(held.progressed).toBe(false)
		const routed = battleWith([0.55, 0, 0.5])
		expect(routed.battle?.data.result).toBe("rout")
		expect(routed.progressed).toBe(true)
		const won = battleWith([0.9999, 0.9999, 0.5])
		expect(won.battle?.data.initialResult).toBe("decisive")
		expect(won.progressed).toBe(true)
	}, 120_000)
})

describe("campaign front", () => {
	const candidates = () => borderOf(war)

	function fought(seed: number): number | undefined {
		const kind = vi.spyOn(BATTLE_KIND, "choose").mockReturnValue({
			kind: "open",
			ambusher: "none",
		})
		const apply = vi.spyOn(CONQUEST, "apply").mockReturnValue(undefined)
		BATTLE.runBattle({
			state: engine,
			warIdx: war.idx,
			eventAttacker: war.attacker,
			rng: HISTORY_RNG.createHistoryRng(seed),
		})
		const province = apply.mock.calls[0]?.[0].province
		kind.mockRestore()
		apply.mockRestore()
		return province
	}

	function arrived(front: number): void {
		reset({ attack: 1000, defend: 1000 })
		war.camps = { attacker: front, defender: front }
		war.frontTime = engine.time - STATE_CLOCK.yearMs
	}

	it("converts distance and mobility to march days", () => {
		expect(
			TECH_EFFECTS.marchDays({ distanceKm: 1800, techLevel: 5 }),
		).toBeCloseTo(60, 9)
		expect(
			TECH_EFFECTS.marchDays({ distanceKm: 1800, techLevel: 6.1 }),
		).toBeCloseTo(60 / 9, 9)
	})

	it("attacks beside the front when a neighbouring target exists", () => {
		setup()
		const inland = (p: number) => inlandOf({ p, defender: war.defender })
		const front = candidates().find((p) => inland(p).length > 0)
		if (front === undefined) throw new Error("defender has no depth")
		const beside = inland(front)
		for (let seed = 1; seed <= 12; seed++) {
			arrived(front)
			engine.occupationCurrent[front] = war.idx
			war.occupied.push(front)
			const target = fought(seed)
			expect(beside).toContain(target)
			expect(war.camps.attacker).toBe(target)
			expect(war.frontTime).toBe(engine.time)
		}
	}, 120_000)

	it("takes the nearest target when none borders the front", () => {
		setup()
		const border = candidates()
		const front = war.attacker
		expect(
			STATE.getProvinceNeighbors({ state: engine, p: front }).some((p) =>
				border.includes(p),
			),
		).toBe(false)
		const nearest = [...border].sort(
			(a, b) =>
				STATE.provinceDistanceSq({ state: engine, a: front, b: a }) -
				STATE.provinceDistanceSq({ state: engine, a: front, b: b }),
		)[0]
		for (let seed = 1; seed <= 4; seed++) {
			arrived(front)
			expect(fought(seed)).toBe(nearest)
		}
	}, 120_000)

	it("postpones a battle until the army could have marched there", () => {
		setup()
		reset({ attack: 1000, defend: 1000 })
		war.camps = { attacker: -1, defender: -1 }
		war.frontTime = engine.time
		const march = vi.spyOn(TECH_EFFECTS, "marchDays").mockReturnValue(60)
		const queue = vi.spyOn(STATE, "queueBattleEvent").mockReturnValue(undefined)
		expect(fought(1)).toBeUndefined()
		expect(queue).toHaveBeenCalledWith({
			state: engine,
			warIdx: war.idx,
			attacker: war.attacker,
			time: engine.time + 60 * STATE_CLOCK.dayMs,
		})
		expect(war.camps.attacker).toBe(-1)
		march.mockReturnValue(0)
		expect(fought(1)).toBeDefined()
		march.mockRestore()
		queue.mockRestore()
	}, 120_000)
})

describe("terrain", () => {
	function field({
		topography,
		vegetation,
	}: {
		topography: number
		vegetation: number
	}) {
		return TERRAIN.battlefield({
			state: {
				provinceTopography: new Uint8Array([topography]),
				provinceVegetation: new Uint8Array([vegetation]),
			} as HistoryState,
			p: 0,
		})
	}

	it("keys defense bonuses by generator labels", () => {
		expect(field({ topography: 1, vegetation: 3 }).topography).toBe("hill")
		expect(field({ topography: 2, vegetation: 3 }).topography).toBe("plateau")
		expect(field({ topography: 1, vegetation: 5 }).defense).toBeCloseTo(1.2, 9)
		expect(field({ topography: 3, vegetation: 5 }).defense).toBeCloseTo(1.3, 9)
		expect(field({ topography: 3, vegetation: 6 }).defense).toBeCloseTo(1.35, 9)
		expect(field({ topography: 0, vegetation: 3 }).defense).toBe(1)
	})

	it("reads water codes at a land target as neutral ground", () => {
		const ocean = field({ topography: 5, vegetation: 0 })
		expect(ocean.topography).toBe("flat")
		expect(ocean.vegetation).toBe("grasslands")
		expect(ocean.water).toBe(true)
		expect(ocean.defense).toBe(1)
		expect(field({ topography: 6, vegetation: 4 }).water).toBe(true)
	})

	it("fills missing generated terrain with neutral codes", () => {
		const terrain = TERRAIN.provinceTerrain({
			topography: null,
			vegetation: null,
			seeds: new Int32Array([0, 1]),
		})
		expect(Array.from(terrain.topography)).toEqual([0, 0])
		expect(Array.from(terrain.vegetation)).toEqual([3, 3])
	})
})
