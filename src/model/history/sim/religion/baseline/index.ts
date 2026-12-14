import type { FamilyTypesParams } from "@/model/history/sim/religion/baseline/types"

const TYPE_COUNT = 5

function familyTypes({
	religionTypes,
	religionFamilies,
}: FamilyTypesParams): Uint8Array {
	let familyCount = 0
	for (const family of religionFamilies)
		familyCount = Math.max(familyCount, family + 1)
	const votes = new Int32Array(familyCount * TYPE_COUNT)
	const firstType = new Int16Array(familyCount).fill(-1)
	for (let religion = 0; religion < religionTypes.length; religion++) {
		const family = religionFamilies[religion]
		if (family < 0) continue
		votes[family * TYPE_COUNT + religionTypes[religion]]++
		if (firstType[family] < 0) firstType[family] = religionTypes[religion]
	}
	return Uint8Array.from({ length: familyCount }, (_, family) => {
		let best = Math.max(0, firstType[family])
		for (let type = 0; type < TYPE_COUNT; type++)
			if (votes[family * TYPE_COUNT + type] > votes[family * TYPE_COUNT + best])
				best = type
		return best
	})
}

export const RELIGION_BASELINE = { familyTypes }
