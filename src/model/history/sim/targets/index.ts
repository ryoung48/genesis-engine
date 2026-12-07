import type {
	ContactShareParams,
	SizeBucketParams,
	TargetProfile,
	TargetProfileParams,
} from "@/model/history/sim/targets/types"
import { TECH_LEVEL } from "@/model/society/tech-level"

const BUCKET_UPPER_BOUNDS = [1, 4, 9, 24, 49, 100, Number.POSITIVE_INFINITY]

const CONNECTED_HELD_SHARE = 0.947
const ISOLATED_HELD_SHARE = 0.28
const CONTACT_MATURITY_YEARS = 1200

const CEILING_LEVELS = [2.855, 3.296, 4.662, 6.19]
const CEILING_PROVINCES = [500, 809, 1870, 2014, 2189]

// Non-desolate provinces of the 204,000-point verification world (seed 14963991).
const REFERENCE_HABITABLE_PROVINCES = 10974

function ceilingAt(leaderLevel: number): number {
	let tier = 0
	while (tier < CEILING_LEVELS.length && leaderLevel >= CEILING_LEVELS[tier])
		tier++
	return CEILING_PROVINCES[tier]
}

function at({
	leaderLevel,
	habitableProvinces,
}: TargetProfileParams): TargetProfile {
	return {
		stateHeld: TECH_LEVEL.stateHeld({ leaderLevel }),
		sizeShares: TECH_LEVEL.sizePlan({ leaderLevel }).percentages.toReversed(),
		ceiling: Math.max(
			1,
			Math.round(
				(ceilingAt(leaderLevel) * habitableProvinces) /
					REFERENCE_HABITABLE_PROVINCES,
			),
		),
	}
}

function contactShare({ years }: ContactShareParams): number {
	return (
		ISOLATED_HELD_SHARE +
		(CONNECTED_HELD_SHARE - ISOLATED_HELD_SHARE) *
			(1 - Math.exp(-Math.max(0, years) / CONTACT_MATURITY_YEARS))
	)
}

function bucketOf({ size }: SizeBucketParams): number {
	let bucket = 0
	while (size > BUCKET_UPPER_BOUNDS[bucket]) bucket++
	return bucket
}

export const TARGET_PROFILE = {
	bucketCount: BUCKET_UPPER_BOUNDS.length,
	at,
	bucketOf,
	contactShare,
}
