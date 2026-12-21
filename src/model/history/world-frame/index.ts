import type {
	DirectReport,
	DirectReportsParams,
	HreMemberNationsParams,
	IsOccupiedParams,
	NationEconomy,
	NationFrameParams,
	NationRelations,
	OrgForeignHoldersParams,
	OrgMemberProvincesParams,
	SameValueParams,
	StabilizeParams,
	ToRenderInputsParams,
	WorldFrame,
} from "@/model/history/world-frame/types"
import { DEJURE } from "@/model/society/dejure"

function emptyRelations(): NationRelations {
	return {
		overlord: -1,
		vassals: [],
		vassalSubjectTypes: [],
		unionSeniorOf: [],
		unionJuniorPartner: -1,
		allies: [],
		guarantees: [],
		royalMarriages: [],
	}
}

function isOccupied({ frame, province }: IsOccupiedParams): boolean {
	return (
		frame.provinceNation[province] >= 0 &&
		frame.provinceController[province] !== frame.provinceNation[province]
	)
}

function hreMemberNations({ frame }: HreMemberNationsParams): Set<number> {
	const nations = new Set<number>()
	for (let province = 0; province < frame.provinceCount; province++) {
		const nationId = frame.provinceNation[province]
		if (frame.provinceHre[province] && nationId >= 0) nations.add(nationId)
	}
	return nations
}

function nationEconomy({
	frame,
	nationId,
}: NationFrameParams): NationEconomy | null {
	if (!frame.economy) return null
	const {
		nations,
		treasury,
		revenue,
		army,
		professionalShare,
		ships,
		budgets,
	} = frame.economy
	for (let index = 0; index < nations.length; index++) {
		if (nations[index] === nationId) {
			return {
				treasury: treasury[index],
				revenue: revenue[index],
				army: army[index],
				professionalShare: professionalShare[index],
				ships: ships[index],
				budget: budgets[index],
				treasurySafe: budgets[index]?.treasurySafe ?? 0,
				treasuryChange: budgets[index]
					? budgets[index].annualBalance + budgets[index].otherChangesTotal
					: 0,
			}
		}
	}
	return null
}

function heldTitles({ frame, nationId }: NationFrameParams): number[] {
	const held: number[] = []
	if (!frame.titles) return held
	for (let title = 0; title < frame.titles.count; title++)
		if (frame.titles.holder[title] === nationId) held.push(title)
	return held
}

function directReports({ frame }: DirectReportsParams): DirectReport[] {
	const { titles } = frame
	if (!titles) return []
	const rank = DEJURE.seatRank({
		titles,
		provinceCount: frame.provinceCount,
		heldOnly: true,
	})
	const members = new Map<number, number[]>()
	for (let p = 0; p < frame.provinceCount; p++) {
		const nation = frame.provinceNation[p]
		if (nation < 0) continue
		const list = members.get(nation)
		if (list) list.push(p)
		else members.set(nation, [p])
	}
	const reports: DirectReport[] = []
	for (const [nation, provinces] of members) {
		const root = frame.nations.get(nation)?.capitalProvince ?? -1
		if (root < 0) continue
		for (const seat of DEJURE.districtSeats({
			titles,
			provinceCount: frame.provinceCount,
			rank,
			ownerOf: frame.provinceNation,
			members: provinces,
			root,
		}))
			reports.push({ seat, tier: rank[seat], nation })
	}
	return reports
}

function orgMemberProvinces({
	frame,
	orgId,
}: OrgMemberProvincesParams): Set<number> {
	const provinces = new Set<number>()
	if (orgId === "HRE") {
		for (let province = 0; province < frame.provinceCount; province++) {
			if (frame.provinceHre[province]) provinces.add(province)
		}
		return provinces
	}
	const memberNations = new Set<number>()
	for (const nation of frame.nations.values()) {
		if (
			nation.organizations.some((organization) => organization.orgId === orgId)
		) {
			memberNations.add(nation.id)
		}
	}
	for (let province = 0; province < frame.provinceCount; province++) {
		if (memberNations.has(frame.provinceNation[province]))
			provinces.add(province)
	}
	for (const organization of frame.organizations) {
		if (organization.orgId === orgId && organization.role === "member_seat") {
			provinces.add(organization.province)
		}
	}
	return provinces
}

function orgForeignHolders({
	frame,
	orgId,
}: OrgForeignHoldersParams): Set<number> {
	const foreignHolders = new Set<number>()
	if (orgId !== "HRE") return foreignHolders
	for (const nationId of hreMemberNations({ frame })) {
		const capital = frame.nations.get(nationId)?.capitalProvince ?? -1
		if (capital < 0 || !frame.provinceHre[capital]) foreignHolders.add(nationId)
	}
	return foreignHolders
}

function toRenderInputs({ frame }: ToRenderInputsParams) {
	const nationCapacity = Math.max(
		0,
		...Array.from(frame.nations.keys(), (nationId) => nationId + 1),
	)
	const seeds = new Int32Array(nationCapacity).fill(-1)
	const names = new Array<string>(nationCapacity).fill("")
	for (const nation of frame.nations.values()) {
		// A nation that only occupies foreign land (no owned province) has no
		// anchor and gets no label.
		if (nation.capitalProvince < 0) continue
		seeds[nation.id] = nation.capitalProvince
		names[nation.id] = nation.name
	}
	return {
		assignment: frame.provinceNation,
		seeds,
		names,
		cultureAssignment: frame.provinceCulture,
		cultureCount: frame.cultures.length,
		cultureNames: frame.cultures.map((culture) => culture.name),
		religionAssignment: frame.provinceReligion,
		religionCount: frame.religions.length,
		religionNames: frame.religions.map((religion) => religion.name),
		cultureByProvince: Array.from(frame.provinceCulture, (id) =>
			id < 0 ? null : (frame.cultures[id]?.key ?? null),
		),
		religionByProvince: Array.from(frame.provinceReligion, (id) =>
			id < 0 ? null : (frame.religions[id]?.key ?? null),
		),
	}
}

function marketCount(frame: WorldFrame): number | null {
	const { markets } = frame
	if (!markets) return null
	let count = 0
	for (let province = 0; province < markets.length; province++)
		if (markets[province] === province) count++
	return count
}

function sameValue({ a, b }: SameValueParams): boolean {
	if (a === b) return true
	if (typeof a !== "object" || typeof b !== "object" || !a || !b) return false
	if (ArrayBuffer.isView(a) || Array.isArray(a)) {
		const x = a as ArrayLike<unknown>
		const y = b as ArrayLike<unknown>
		if (x.length !== y.length) return false
		for (let i = 0; i < x.length; i++)
			if (!sameValue({ a: x[i], b: y[i] })) return false
		return true
	}
	if (a instanceof Map) {
		if (!(b instanceof Map) || a.size !== b.size) return false
		for (const [key, value] of a)
			if (!b.has(key) || !sameValue({ a: value, b: b.get(key) })) return false
		return true
	}
	const x = a as Record<string, unknown>
	const y = b as Record<string, unknown>
	const keys = Object.keys(x)
	if (keys.length !== Object.keys(y).length) return false
	return keys.every((key) => sameValue({ a: x[key], b: y[key] }))
}

function stabilize({ previous, next }: StabilizeParams): WorldFrame {
	const kept: Record<string, unknown> = { ...next }
	const before = previous as unknown as Record<string, unknown>
	let changed = false
	for (const key of Object.keys(kept)) {
		if (key === "timeMs") continue
		if (sameValue({ a: before[key], b: kept[key] })) kept[key] = before[key]
		else changed = true
	}
	return changed ? (kept as unknown as WorldFrame) : previous
}

export const FRAME = {
	stabilize,
	marketCount,
	nationEconomy,
	emptyRelations,
	isOccupied,
	hreMemberNations,
	heldTitles,
	directReports,
	orgMemberProvinces,
	orgForeignHolders,
	toRenderInputs,
}
