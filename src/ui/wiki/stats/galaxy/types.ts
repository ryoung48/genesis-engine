import type { PackedWorlds } from "@/model/celestial/galaxy/worlds/types"
import type { OrbitBody, TideLock } from "@/model/celestial/orbit-body/types"

export interface WorldSelection {
	worlds: PackedWorlds
	rows: readonly number[]
}

export interface WorldClassificationSelection extends WorldSelection {
	bodyKind: "planet" | "moon"
	classification: string
}

export interface SystemSelection {
	worlds: PackedWorlds
	systemIndices: readonly number[]
}

export type TiltInput = Pick<OrbitBody, "tideLockStatus" | "axialTiltDeg">

export interface RotationInput
	extends Pick<OrbitBody, "tideLockStatus" | "siderealDayHours"> {
	tideLockType: TideLock["type"] | undefined
}
