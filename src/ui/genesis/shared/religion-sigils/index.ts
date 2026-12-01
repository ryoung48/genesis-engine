import type { ReligionSigilFamilyParams } from "@/ui/genesis/shared/religion-sigils/types"

function family({
	world,
	religionId,
	religionKey,
	earthFamilies,
}: ReligionSigilFamilyParams): string | null {
	if (!world) return null
	if (world.isEarthImport) {
		const group = earthFamilies?.get(religionKey)
		return group ? `earth:${group}` : null
	}
	const id = world.religionFamilies?.[religionId]
	return id !== undefined && id >= 0
		? `world:${world.params.seed}:family:${id}`
		: null
}

export const RELIGION_SIGILS = { family }
