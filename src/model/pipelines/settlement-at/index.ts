import { TARGET_PROFILE } from "@/model/history/sim/targets"
import type {
	HeldAtParams,
	SettlementAt,
	SettlementAtParams,
} from "@/model/pipelines/settlement-at/types"
import { FARMING_WAY_OF_LIFE } from "@/model/society/farming/way-of-life"
import { MIGRATION } from "@/model/society/migration"
import { TECH_LEVEL } from "@/model/society/tech-level"

const AGRARIAN_PREFERENCE_FLOOR = 0.05
const FARMING_GATE_YEARS = 4000

function agrarianPreference(share: number): number {
	return AGRARIAN_PREFERENCE_FLOOR + (1 - AGRARIAN_PREFERENCE_FLOOR) * share
}

function at({
	source,
	startYear,
	leaderLevel,
}: SettlementAtParams): SettlementAt {
	const { provinces, migration, farming } = source
	const wayOfLife = FARMING_WAY_OF_LIFE.wayOfLife({
		farming,
		graph: provinces,
		year: startYear,
		leaderLevel,
	})
	const wave = Math.fround(
		MIGRATION.waveOf({ year: startYear, horizonYear: source.horizonYear }),
	)
	const settledMask = new Uint8Array(provinces.count)
	const settledAtStart = new Uint8Array(provinces.count)
	let settledCount = 0
	for (let p = 0; p < provinces.count; p++) {
		if (provinces.desolate[p]) continue
		settledMask[p] = 1
		settledAtStart[p] = migration.arrivalYear[p] <= startYear ? 1 : 0
		settledCount += settledAtStart[p]
	}
	const agrarianShare = Float32Array.from(
		settledAtStart,
		(settled, province) =>
			settled ? wayOfLife.farm[province] + wayOfLife.herd[province] : 0,
	)
	const farmingGate = (
		globalThis as { process?: { env: Record<string, string | undefined> } }
	).process?.env.STATE_GATE?.includes("G")
	const stateLand = Uint8Array.from(settledAtStart, (settled, p) =>
		settled &&
		(!farmingGate ||
			startYear -
				Math.min(farming.adoptionYear[p], farming.herdAdoptionYear[p]) >=
				FARMING_GATE_YEARS)
			? 1
			: 0,
	)
	return {
		wave,
		settledMask,
		settledAtStart,
		settledCount,
		agrarianShare,
		wayOfLife,
		stateLand,
		stateLandCount: stateLand.reduce((sum, value) => sum + value, 0),
	}
}

function held({
	source,
	startYear,
	leaderLevel,
	settlement,
	required,
}: HeldAtParams): Uint8Array {
	const { provinces, migration } = source
	const { agrarianShare, stateLand } = settlement
	return MIGRATION.heldCore({
		provinces,
		suitability: Float64Array.from(
			migration.suitability,
			(value, p) => value * agrarianPreference(agrarianShare[p]),
		),
		settled: stateLand,
		siteScore: Float32Array.from(
			source.siteScore,
			(value, p) => value * agrarianPreference(agrarianShare[p]),
		),
		heldWeight: Float32Array.from(migration.contactYear, (year, p) =>
			stateLand[p]
				? TARGET_PROFILE.contactShare({ years: startYear - year }) *
					agrarianPreference(agrarianShare[p])
				: 0,
		),
		activeCradles: MIGRATION.activeCradles({
			cradles: source.cradles,
			year: startYear,
		}),
		fallbackSource: migration.origin,
		required,
		count: Math.min(
			settlement.stateLandCount,
			Math.round(
				TECH_LEVEL.stateHeld({ leaderLevel }) * settlement.settledCount,
			),
		),
		r_xyz: source.r_xyz,
		planetRadiusKm: source.planetRadiusKm,
	})
}

export const SETTLEMENT_AT = { at, held }
