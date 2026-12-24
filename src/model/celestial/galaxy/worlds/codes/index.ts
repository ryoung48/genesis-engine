import type {
	CodeTable,
	WorldCodeTables,
	WorldFlag,
} from "@/model/celestial/galaxy/worlds/types"

const ABSENT_CODE = 255

function createCodeTable<T extends string>(
	values: Record<T, number>,
): CodeTable<T> {
	const order: T[] = []
	for (const value of Object.keys(values) as T[]) order[values[value]] = value
	return {
		encode: (value) => {
			if (value === undefined) return ABSENT_CODE
			const code = values[value]
			if (code === undefined) throw new Error(`Unknown world value: ${value}`)
			return code
		},
		decode: (code) => order[code],
	}
}

const TABLES: WorldCodeTables = {
	classification: createCodeTable({
		acheronian: 0,
		arid: 1,
		asphodelian: 2,
		asteroid: 3,
		"asteroid belt": 4,
		chthonian: 5,
		"geo-cyclic": 6,
		"geo-tidal": 7,
		hebean: 8,
		helian: 9,
		"jani-lithic": 10,
		jovian: 11,
		meltball: 12,
		oceanic: 13,
		panthalassic: 14,
		"proto-dwarf": 15,
		"proto-helian": 16,
		"proto-terrestrial": 17,
		rockball: 18,
		snowball: 19,
		stygian: 20,
		tectonic: 21,
		telluric: 22,
		vesperian: 23,
	}),
	group: createCodeTable({
		"asteroid belt": 0,
		dwarf: 1,
		terrestrial: 2,
		helian: 3,
		jovian: 4,
	}),
	zone: createCodeTable({ epistellar: 0, inner: 1, outer: 2 }),
	composition: createCodeTable({
		"Exotic Ice": 0,
		"Mostly Ice": 1,
		"Mostly Rock": 2,
		"Rock and Metal": 3,
		"Mostly Metal": 4,
		"Compressed Metal": 5,
		Carbon: 6,
		"Hydrogen-Helium Envelope": 7,
	}),
	orbitRange: createCodeTable({ inner: 0, middle: 1, outer: 2, extreme: 3 }),
	tideLockType: createCodeTable({ solar: 0, lunar: 1, planet: 2 }),
	tideLockStatus: createCodeTable({ "1:1": 0, "3:2": 1 }),
}

const FLAGS: Record<WorldFlag, number> = {
	breathable: 1,
	circumbinary: 2,
	trojan: 4,
	minorRings: 8,
	majorRings: 16,
	twinMoon: 32,
	beltResident: 64,
	coOrbital: 128,
	mainWorld: 256,
}

export const WORLD_CODES = {
	...TABLES,
	flags: FLAGS,
	absentLevel: -128,
}
