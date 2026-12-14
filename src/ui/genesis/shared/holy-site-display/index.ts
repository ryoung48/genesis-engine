import { HOLY_SITES } from "@/model/history/sim/religion/holy-sites"
import type { HolySites } from "@/model/history/sim/religion/holy-sites/types"
import { HOLY_SITE_ICON_PATHS } from "@/ui/components/primitives/icons/holy-site-icon-paths"
import { uiHolySiteBadges } from "@/ui/components/tokens"
import { HAZARD_BADGES } from "@/ui/genesis/shared/hazard-badges"
import type {
	HolySiteBadgesParams,
	HolySiteRow,
	HolySiteRowsParams,
	ProvinceEntriesParams,
	ProvinceHolySites,
} from "@/ui/genesis/shared/holy-site-display/types"
import type { MapBadge } from "@/ui/genesis/shared/map-badges/types"
import { rgbToCss } from "@/ui/genesis/shared/ui-format"

const SEAT_RANK = 0
const EMINENT_RANK = 1
const MINOR_RANK = 2
const cache = new WeakMap<HolySites, Map<number, ProvinceHolySites>>()

function provinceEntries({
	world,
}: ProvinceEntriesParams): Map<number, ProvinceHolySites> {
	const holySites = world?.holySites
	const entries = new Map<number, ProvinceHolySites>()
	if (!holySites) return entries
	const cached = cache.get(holySites)
	if (cached) return cached
	const per = HOLY_SITES.sitesPerReligion
	const entry = (province: number) => {
		let found = entries.get(province)
		if (!found) {
			found = {
				province,
				owners: [],
				holySee: [],
				seat: [],
				temporal: [],
			}
			entries.set(province, found)
		}
		return found
	}
	for (let slot = 0; slot < holySites.sites.length; slot++) {
		const province = holySites.sites[slot]
		if (province >= 0)
			entry(province).owners.push({
				religion: Math.floor(slot / per),
				eminent: holySites.eminent[slot] === 1,
			})
	}
	for (let religion = 0; religion < holySites.headKind.length; religion++) {
		const seat = holySites.religiousSeat[religion]
		if (seat < 0) continue
		const kind = holySites.headKind[religion]
		if (kind === HOLY_SITES.headKind.spiritual)
			(holySites.landed[religion]
				? entry(seat).holySee
				: entry(seat).seat
			).push(religion)
		else if (kind === HOLY_SITES.headKind.temporal)
			entry(seat).temporal.push(religion)
	}
	for (const found of entries.values())
		found.owners.sort(
			(a, b) =>
				Number(b.eminent) - Number(a.eminent) || a.religion - b.religion,
		)
	cache.set(holySites, entries)
	return entries
}

function suffix(count: number): string {
	return count > 1 ? ` +${count - 1}` : ""
}

function badges({ world, getReligionName }: HolySiteBadgesParams): MapBadge[] {
	const colors = world?.religions?.colors
	const seeds = world?.provinces?.seeds
	if (!world || !colors || !seeds) return []
	const color = (religion: number) =>
		rgbToCss([
			colors[3 * religion],
			colors[3 * religion + 1],
			colors[3 * religion + 2],
		])
	return Array.from(provinceEntries({ world }).values(), (entry) => {
		const landed = entry.holySee.length > 0
		const spiritual = landed || entry.seat.length > 0
		const temporal = entry.temporal.length > 0
		const leader = landed
			? entry.holySee
			: spiritual
				? entry.seat
				: temporal
					? entry.temporal
					: [entry.owners[0].religion]
		const eminent = entry.owners.some((owner) => owner.eminent)
		const name = getReligionName(leader[0])
		return HAZARD_BADGES.badge({
			id: entry.province,
			r_xyz: world.mesh.r_xyz,
			region: seeds[entry.province],
			text: landed
				? `Holy See · ${name}${suffix(leader.length)}`
				: spiritual
					? `Seat · ${name}${suffix(leader.length)}`
					: temporal
						? `Head · ${name}${suffix(leader.length)}`
						: `${name}${suffix(entry.owners.length)}`,
			swatch: color(leader[0]),
			icon: spiritual
				? HOLY_SITE_ICON_PATHS.spiritualSeat
				: temporal
					? HOLY_SITE_ICON_PATHS.temporalSeat
					: HOLY_SITE_ICON_PATHS.site,
			iconColor:
				landed || temporal || (!spiritual && eminent)
					? uiHolySiteBadges.eminent
					: uiHolySiteBadges.minor,
			rank:
				spiritual || temporal ? SEAT_RANK : eminent ? EMINENT_RANK : MINOR_RANK,
		})
	})
}

function rows({
	world,
	province,
	getReligionName,
}: HolySiteRowsParams): HolySiteRow[] {
	const entry = provinceEntries({ world }).get(province)
	if (!entry) return []
	const names = (religions: number[]) =>
		religions.map(getReligionName).join(", ")
	return [
		...(entry.owners.length > 0
			? [
					{
						label: "Holy site",
						value: names(entry.owners.map((owner) => owner.religion)),
					},
				]
			: []),
		...(entry.holySee.length > 0
			? [
					{
						label: "Holy See",
						value: `Holy See of ${names(entry.holySee)} (theocracy)`,
					},
				]
			: []),
		...(entry.seat.length > 0
			? [{ label: "Seat", value: `Seat of ${names(entry.seat)}` }]
			: []),
		...(entry.temporal.length > 0
			? [{ label: "Head", value: `Head of ${names(entry.temporal)}` }]
			: []),
	]
}

export const HOLY_SITE_DISPLAY = { badges, provinceEntries, rows }
