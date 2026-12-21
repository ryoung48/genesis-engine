import { AURA_PICKS } from "@/model/starreach/apocalypse/aura-picks" // M32
import { COMPONENTS } from "@/model/starreach/designs/components" // M35
import { COUNTER } from "@/model/starreach/designs/counter"
import { DESIGN_STATS } from "@/model/starreach/designs/stats"
import type {
	AuxAtParams,
	AuxCursor,
	BuildParams,
	ComputerPickParams,
	DesignSection,
	Fit,
	FitDimension,
	LadderParams,
	Layout,
	KeyParams,
	LayoutAtParams,
	LineParams,
	Menu,
	MenuParams,
	PickParams,
	PlaceParams,
	PreferredLineParams,
	PickSectionParams,
	ReduceParams,
	RoleWeaponsParams,
	Reduction,
	SectionFillParams,
	SectionScoreParams,
	SizedUtility,
	SpecialParams,
	UtilityLadderParams,
} from "@/model/starreach/designs/layout/types"
import type { ComputerRow, SectionRow, SlotKind, UtilityKind, UtilityRow, WeaponLine, WeaponRow, WeaponSlotSize } from "@/model/starreach/tables/types"

const GENERAL_LINES: readonly WeaponLine[] = ["mass-driver", "laser", "autocannon", "plasma", "missile"]
const DROP_ORDER: readonly Exclude<FitDimension, "ftl" | "aux">[] = ["shield", "weapon", "thruster"]
const AUX_KINDS: readonly UtilityKind[] = ["afterburner", "shield-booster", "auto-repair", "fire-control", "shield-hardener", "armor-hardener"]
const WEAPON_SIZES: readonly WeaponSlotSize[] = ["small", "medium", "large", "launcher", "point-defense", "extra-large", "titanic", "planet-killer"]
const SIZED: readonly SizedUtility[] = ["small", "medium", "large"]

function byTierDescending<Row extends { tier: number }>(rows: Row[]): Row[] {
	return [...rows].sort((a, b) => b.tier - a.tier)
}

function bestLine({ weapons, profile }: LineParams): WeaponLine | undefined {
	let best: WeaponLine | undefined
	let bestScore = -1
	for (const line of new Set(weapons.map((row) => row.line))) {
		const top = byTierDescending(weapons.filter((row) => row.line === line))[0]!
		const score = COUNTER.lineScore({ weapon: top, profile })
		if (score > bestScore) {
			best = line
			bestScore = score
		}
	}
	return best
}

function favored({ weapons, preferred }: Omit<RoleWeaponsParams, "role">): WeaponRow[] {
	const matching = weapons.filter((row) => row.damageType === preferred)
	return matching.length > 0 ? matching : weapons
}

function roleWeapons({ weapons, role, preferred }: RoleWeaponsParams): WeaponRow[] {
	const ofRole = weapons.filter((row) => row.roles.includes(role))
	if (ofRole.length === 0) return favored({ weapons, preferred })
	const tagged = favored({ weapons: ofRole, preferred })
	const narrowest = Math.min(...tagged.map((row) => row.roles.length))
	return tagged.filter((row) => row.roles.length === narrowest)
}

function preferredLine({ weapons, profile, role, preferred }: PreferredLineParams): WeaponLine {
	const small = weapons.filter((row) => row.size === "small" && GENERAL_LINES.includes(row.line))
	return bestLine({ weapons: roleWeapons({ weapons: small, role, preferred }), profile })!
}

function ladder({ weapons, size, line, profile, role, preferred }: LadderParams): WeaponRow[] {
	const ofSize = roleWeapons({ weapons: weapons.filter((row) => row.size === size), role, preferred })
	const chosen = ofSize.some((row) => row.line === line) ? line : bestLine({ weapons: ofSize, profile })
	return byTierDescending(ofSize.filter((row) => row.line === chosen))
}

function bestComputer({ computers, hull, role }: ComputerPickParams): ComputerRow {
	const onHull = computers.filter((row) => row.hulls.includes(hull))
	const tagged = onHull.filter((row) => row.roles.includes(role))
	const pool = tagged.length > 0 ? tagged : onHull.filter((row) => row.role === "default")
	return [...pool].sort((a, b) => b.aiWeight - a.aiWeight || b.tier - a.tier || a.cost.alloys! - b.cost.alloys! || a.id.localeCompare(b.id))[0]!
}

function auxMenu(utilities: UtilityRow[]): UtilityRow[] {
	const best: UtilityRow[] = []
	for (const kind of AUX_KINDS) {
		const top = byTierDescending(utilities.filter((row) => row.kind === kind && row.slot === "aux"))[0]
		if (top !== undefined) best.push(top)
	}
	return best.sort((a, b) => b.aiWeight - a.aiWeight || a.id.localeCompare(b.id))
}

function utilityLadder({ utilities, kind, hull, slot }: UtilityLadderParams): UtilityRow[] {
	return byTierDescending(utilities.filter((row) => row.kind === kind && row.slot === slot && (row.hull === "any" || row.hull === hull)))
}

function bestSpecials({ utilities }: { utilities: UtilityRow[] }): UtilityRow[] {
	const best = new Map<string, UtilityRow>()
	for (const row of utilities) {
		if (row.kind !== "special") continue
		const known = best.get(row.path)
		if (known === undefined || row.tier > known.tier) best.set(row.path, row)
	}
	return [...best.values()].sort((a, b) => b.aiWeight - a.aiWeight || a.id.localeCompare(b.id))
}

function specialsFor({ menu, sections }: SpecialParams): UtilityRow[] {
	return menu.special.filter((row) => sections.some((section) => section.roles.some((role) => row.roles.includes(role))))
}

function place({ filled, sections, specials }: PlaceParams): void {
	let next = 0
	for (let index = filled.length - 1; index >= 0 && next < specials.length; index--) {
		const open = sections[index]!.utility.small + sections[index]!.utility.medium + sections[index]!.utility.large
		for (let slot = open - 1; slot >= 0 && next < specials.length; slot--) {
			filled[index]!.utilities[slot] = specials[next]!.id
			next += 1
		}
	}
}

function menuOf({ hull, role, available, line, profile, preference }: MenuParams): Menu {
	const { weapons, utilities, craft, computers } = available
	const standard = COMPONENTS.hull({ id: hull }).reactorClass // M35 bio hulls use the reactor, thruster and sensor ladders of their standard class
	const sized = (kind: UtilityKind) =>
		Object.fromEntries(SIZED.map((slot) => [slot, utilityLadder({ utilities, kind, hull, slot })])) as Record<SizedUtility, UtilityRow[]>
	return {
		weapons: Object.fromEntries(WEAPON_SIZES.map((size) => [size, ladder({ weapons, size, line, profile, role, preferred: preference.weapon })])) as Record<WeaponSlotSize, WeaponRow[]>,
		craft: byTierDescending(craft),
		jumpDrive: utilityLadder({ utilities, kind: "jump-drive", hull: standard, slot: "fixed" }),
		armor: sized("armor"),
		shield: sized("shield"),
		reactor: utilityLadder({ utilities, kind: "reactor", hull: standard, slot: "fixed" }),
		thruster: utilityLadder({ utilities, kind: "thruster", hull: standard, slot: "fixed" }),
		sensor: utilityLadder({ utilities, kind: "sensor", hull: standard, slot: "fixed" }),
		growth: utilityLadder({ utilities, kind: "growth", hull, slot: "fixed" }), // M35
		special: bestSpecials({ utilities }), // M36
		booster: utilityLadder({ utilities, kind: "reactor-booster", hull: standard, slot: "aux" }),
		aux: auxMenu(utilities),
		computer: bestComputer({ computers, hull, role }),
		armorShare: preference.armorRatio / (preference.armorRatio + preference.shieldsRatio),
	}
}

function pick<Row>({ ladder: rows, drop }: PickParams<Row>): Row | undefined {
	return rows[Math.min(drop, rows.length - 1)]
}

function slotValue({ menu, profile, candidate: size }: { menu: Menu; profile: SectionScoreParams["profile"]; candidate: SlotKind }): number {
	if (size === "hangar") {
		const craft = menu.craft[0]
		return craft === undefined ? 0 : COUNTER.craftValue({ craft, profile })
	}
	const weapon = menu.weapons[size][0]
	if (weapon === undefined) return 0
	return size === "point-defense" ? COUNTER.pointDefenseValue({ weapon, profile }) : COUNTER.weaponValue({ weapon, profile })
}

function sectionScore({ menu, profile, candidate }: SectionScoreParams): number {
	let total = 0
	for (const size of candidate.weapons) total += slotValue({ menu, profile, candidate: size })
	return total
}

function pickSection({ menu, profile, candidates, role }: PickSectionParams): SectionRow {
	const defense = menu.weapons["point-defense"][0]
	const wantsPointDefense = defense !== undefined && COUNTER.pointDefenseValue({ weapon: defense, profile }) > 0
	const tagged = candidates.filter((row) => row.roles.includes(role) || (wantsPointDefense && row.weapons.includes("point-defense")))
	return [...(tagged.length > 0 ? tagged : candidates)].sort(
		(a, b) =>
			sectionScore({ menu, profile, candidate: b }) - sectionScore({ menu, profile, candidate: a }) ||
			a.cost.alloys! - b.cost.alloys! ||
			a.id.localeCompare(b.id),
	)[0]!
}

function auxAt({ menu, index, total, fit }: AuxAtParams): UtilityRow | undefined {
	const dropped = index >= total - fit.aux
	if (dropped || menu.aux.length === 0) return menu.booster[0]
	return menu.aux[index % menu.aux.length]
}

function fillSection({ menu, section, fit, aux }: SectionFillParams): DesignSection {
	const weapons: string[] = []
	const craft: string[] = []
	for (const size of section.weapons) {
		if (size === "hangar") {
			const wing = pick({ ladder: menu.craft, drop: fit.weapon })
			if (wing !== undefined) craft.push(wing.id)
			continue
		}
		const weapon = pick({ ladder: menu.weapons[size], drop: fit.weapon })
		if (weapon !== undefined) weapons.push(weapon.id)
	}
	const utilities: string[] = []
	for (const size of SIZED) {
		const slots = section.utility[size]
		const armorSlots = Math.round(slots * menu.armorShare)
		const shield = fit.shield < menu.shield[size].length ? menu.shield[size][fit.shield] : undefined
		for (let slot = 0; slot < slots; slot++) {
			const row = slot < armorSlots || shield === undefined ? menu.armor[size][0] : shield
			if (row !== undefined) utilities.push(row.id)
		}
	}
	for (let slot = 0; slot < section.utility.aux; slot++) {
		const row = auxAt({ menu, index: aux.placed, total: aux.total, fit })
		aux.placed += 1
		if (row !== undefined) utilities.push(row.id)
	}
	return { section: section.id, weapons, craft, utilities }
}

function layoutAt({ hull, role, line, menu, sections, fit }: LayoutAtParams): Layout {
	const aux: AuxCursor = { placed: 0, total: sections.reduce((sum, section) => sum + section.utility.aux, 0) }
	const filled = sections.map((section) => fillSection({ menu, section, fit, aux }))
	place({ filled, sections, specials: specialsFor({ menu, sections }) }) // M36
	return {
		hull,
		role,
		computer: menu.computer.id,
		line,
		sections: filled,
		reactor: menu.reactor[0]!.id,
		thruster: pick({ ladder: menu.thruster, drop: fit.thruster })!.id,
		sensor: menu.sensor[0]!.id,
		ftl: fit.ftl === 0 ? (menu.jumpDrive[0]?.id ?? null) : null,
		aura: hull === "titan" ? AURA_PICKS.pick({ line }) : "", // M32
		growth: menu.growth[0]?.id ?? "", // M35
	}
}

function key({ layout }: KeyParams): string {
	return JSON.stringify([layout.hull, layout.role, layout.computer, layout.line, layout.sections, layout.reactor, layout.thruster, layout.sensor, layout.ftl, layout.aura, layout.growth])
}

function reduceFit({ hull, role, line, menu, sections, fit, layout }: ReduceParams): Reduction | undefined {
	let best: Reduction | undefined
	for (const dimension of DROP_ORDER) {
		const candidateFit = { ...fit, [dimension]: fit[dimension] + 1 }
		const candidate = layoutAt({ hull, role, line, menu, sections, fit: candidateFit })
		if (key({ layout: candidate }) === key({ layout })) continue
		const power = DESIGN_STATS.power({ layout: candidate })
		if (best === undefined || power > best.power) best = { fit: candidateFit, layout: candidate, power }
	}
	if (best !== undefined || layout.ftl === null) return best
	const candidateFit = { ...fit, ftl: 1 }
	const candidate = layoutAt({ hull, role, line, menu, sections, fit: candidateFit })
	return { fit: candidateFit, layout: candidate, power: DESIGN_STATS.power({ layout: candidate }) }
}

function build({ hull, role, available: offered, profile, preference }: BuildParams): Layout {
	const available = { ...offered, weapons: offered.weapons.filter((row) => COMPONENTS.fits({ id: row.id, hull })), utilities: offered.utilities.filter((row) => COMPONENTS.fits({ id: row.id, hull })) } // M36
	const line = preferredLine({ weapons: available.weapons, profile, role, preferred: preference.weapon })
	const menu = menuOf({ hull, role, available, line, profile, preference })
	const rows = available.sections.filter((row) => row.hull === hull)
	const positions = [...new Set(rows.map((row) => row.position))]
	const sections = positions.map((position) => pickSection({ menu, profile, role, candidates: rows.filter((row) => row.position === position) }))
	const auxSlots = sections.reduce((sum, section) => sum + section.utility.aux, 0)
	let fit: Fit = { shield: 0, weapon: 0, thruster: 0, ftl: 0, aux: 0 }
	let layout = layoutAt({ hull, role, line, menu, sections, fit })
	while (DESIGN_STATS.power({ layout }) < 0) {
		if (fit.aux < auxSlots && menu.aux.length > 0) {
			fit = { ...fit, aux: fit.aux + 1 }
			layout = layoutAt({ hull, role, line, menu, sections, fit })
			continue
		}
		const stepped = reduceFit({ hull, role, line, menu, sections, fit, layout })
		if (stepped === undefined) throw new Error(`design for ${hull} cannot reach non-negative power`)
		fit = stepped.fit
		layout = stepped.layout
	}
	return layout
}

export const DESIGN_LAYOUT = { build, key }
