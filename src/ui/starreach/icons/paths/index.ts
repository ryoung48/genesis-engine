import { uiStarreach } from "@/ui/components/tokens"
import type { YieldRowParams } from "./types"
import type {
	DepositIcon,
	DepositParams,
	FeatureParams,
	IconId,
	ResourceIconId,
} from "@/ui/starreach/icons/paths/types"

const ICON_PATHS: Record<IconId, string> = {
	"dark-flux":
		"M12 2 Q21 10 12 22 Q3 14 12 2 Z M2 12 Q10 3 22 12 Q14 21 2 12 Z",
	"lattice-crystals": "M12 2 L18 7.5 V16.5 L12 22 L6 16.5 V7.5 Z M12 7.5 L15 10.5 V14 L12 17 L9 14 V10.5 Z M8.5 9 V15",
	"living-metal":
		"M12 2 Q20 12 20 15 A8 7 0 0 1 4 15 Q4 12 12 2 Z M8 14 Q8 18 12 18",
	nanites:
		"M7 2 L12 5 V11 L7 14 L2 11 V5 Z M12 5 L17 2 L22 5 V11 L17 14 L12 11 M7 14 V19 L12 22 L17 19 V14",
	"nebular-gas":
		"M12 2 C13 7 7 8 9 13 Q6 12 6 9 C1 16 6 22 12 22 C19 22 23 14 17 8 Q17 11 15 12 Q17 6 12 2 Z M12 15 Q8 20 12 22 Q16 20 12 15 Z",
	"void-ore": "M12 2 C9 7 5 11 5 15 A7 7 0 0 0 19 15 C19 11 15 7 12 2 Z M12 18 A3 3 0 1 1 15 15 A1.5 1.5 0 1 1 12 15",
	"volatile-particulates": "M9 11 A3 3 0 1 0 9 17 A3 3 0 1 0 9 11 Z M16 5 A2 2 0 1 0 16 9 A2 2 0 1 0 16 5 Z M17 14 A1.5 1.5 0 1 0 17 17 A1.5 1.5 0 1 0 17 14 Z M4 5 L6 7 M11 3 V6 M2 14 H4 M20 10 L22 9 M13 20 L14 22",
	"entropy-crystals":
		"M12 2 L17 8 L15 16 H9 L7 8 Z M12 2 V16 M4 14 L7 20 H17 L20 14",
	energy: "M13 2 L5 13 H11 L10 22 L19 10 H13 Z",
	minerals: "M7 4 H17 L21 9 L12 21 L3 9 Z M3 9 H21 M8 9 L10 4 M16 9 L14 4 M8 9 L12 21 M16 9 L12 21",
	food: "M12 21 V9 M12 9 C8 9 6 6 6 3 C10 3 12 5 12 9 M12 12 C16 12 18 9 18 6 C14 6 12 8 12 12 M12 16 C9 16 7 14 7 11 C10 11 12 13 12 16",
	alloys: "M4 17 L7 9 H17 L20 17 Z M7 9 L9 5 H15 L17 9",
	"consumer-goods": "M5 8 H19 L18 21 H6 Z M9 8 V6 A3 3 0 0 1 15 6 V8",
	unity:
		"M12 3 C14 7 18 9 18 14 A6 6 0 0 1 6 14 C6 11 8 10 9 8 C10 10 11 10 12 3 Z",
	influence: "M4 18 L3 7 L8 11 L12 5 L16 11 L21 7 L20 18 Z",
	trade: "M4 8 H18 M14 4 L18 8 L14 12 M20 16 H6 M10 12 L6 16 L10 20",
	physics:
		"M12 3 A4 9 0 1 0 12 21 A4 9 0 1 0 12 3 M3 12 A9 4 0 1 0 21 12 A9 4 0 1 0 3 12 M11 12 H13",
	society:
		"M8 5 A3 3 0 1 0 8 11 A3 3 0 1 0 8 5 M16 7 A2.5 2.5 0 1 0 16 12 A2.5 2.5 0 1 0 16 7 M3 20 C3 15 13 15 13 20 M13 20 C13 16 21 16 21 20",
	engineering:
		"M10.5 2 H13.5 L14 4.6 L15.8 5.4 L18 4 L20 6 L18.6 8.2 L19.4 10 L22 10.5 V13.5 L19.4 14 L18.6 15.8 L20 18 L18 20 L15.8 18.6 L14 19.4 L13.5 22 H10.5 L10 19.4 L8.2 18.6 L6 20 L4 18 L5.4 15.8 L4.6 14 L2 13.5 V10.5 L4.6 10 L5.4 8.2 L4 6 L6 4 L8.2 5.4 L10 4.6 Z M12 8.6 A3.4 3.4 0 1 0 12 15.4 A3.4 3.4 0 1 0 12 8.6 Z",
	amenities:
		"M12 3 A9 9 0 1 0 12 21 A9 9 0 1 0 12 3 M8 14 C9 17 15 17 16 14 M9 9 V10 M15 9 V10",
	stability: "M12 3 L20 6 V12 C20 17 16 20 12 21 C8 20 4 17 4 12 V6 Z",
	pops: "M12 4 A3.5 3.5 0 1 0 12 11 A3.5 3.5 0 1 0 12 4 M5 21 C5 14 19 14 19 21",
	strategic:
		"M12 2 L19 9 L12 22 L5 9 Z M5 9 H19 M12 2 L9 9 L12 22 M12 2 L15 9 L12 22",
	"feature-positive":
		"M12 3 A9 9 0 1 0 12 21 A9 9 0 1 0 12 3 M12 8 V16 M8 12 H16",
	"feature-negative": "M12 3 A9 9 0 1 0 12 21 A9 9 0 1 0 12 3 M8 12 H16",
	"feature-mixed":
		"M12 3 A9 9 0 1 0 12 21 A9 9 0 1 0 12 3 M12 6.5 V12.5 M9 9.5 H15 M9 16.5 H15",
	deposit: "M3 19 L9 8 L13 14 L16 10 L21 19 Z",
	settled: "M3 21V10H9V21 M9 21V3H16V21 M16 21V13H21V21 M1 21H23 M12 7H13 M12 11H13 M12 15H13",
	unsettled: "M22 12A10 10 0 1 1 2 12A10 10 0 1 1 22 12 M3 9L8 10L11 13L9 16L10 21 M14 3L13 7L18 10L22 9 M21 14L17 13L14 16L16 21",
	"pre-ftl": "M2 20L12 4L22 20Z M9 20L12 14L15 20 M9 2L14 8 M15 2L10 8",
	enclave: "M5 21 H19 V18 H5 Z M7.5 18 L8.5 10 H15.5 L16.5 18 M7 10 H17 V4 H14.5 V6.5 H13 V4 H11 V6.5 H9.5 V4 H7 Z",
	archaeology: "M3 5Q12 2 21 13L14 10L5 21L3 19L12 8Z M13 7L16 3",
	nebula: "M7 18A4 4 0 0 1 6 10A5 5 0 0 1 15.5 8A4.5 4.5 0 0 1 18 17Z M3 21H3.1 M20 4H20.1 M21 21H21.1",
	anomaly: "M3 10A7 7 0 1 1 17 10A7 7 0 1 1 3 10 M15 15L22 22 M8 8C8 5 13 5 12 8Q12 9 10 10V11 M10 14H10.1",
	warships: "M3 2L8 4L18 15L15 18L4 8Z M13 20L20 13 M17 17L22 22 M14 7L17 4L22 2L21 8L17 12 M9 14L6 17 M4 13L11 20 M7 17L2 22",
	wormhole: "M22 12C22 2 8 0 4 8C0 16 10 23 16 17C21 12 14 6 10 10C7 13 11 16 13 13 M2 13C2 22 15 25 21 16",
	colony: "M4 11 L12 4 L20 11 V20 H4 Z M10 20 V14 H14 V20",
	"colony-ship":
		"M3 15 H21 L17 21 H7 Z M12 15 V10 Q3 10 4 4 Q12 4 12 10 Q12 2 21 2 Q21 10 12 10",
	military: "M12 2 L22 21 L12 17 L2 21 Z",
	transport: "M12 2 L22 12 L12 22 L2 12 Z M8 12 H16 M12 8 V16",
	survey: "M3 11 L17 3 L21 10 L6 16 Z M12 14 L7 22 M12 14 L17 22 M15 4 L19 11",
	construction:
		"M3 19 L12 10 Q10 3 17 3 L15 7 L18 10 L22 7 Q22 14 15 13 L6 22 Z",
	fleet: "M12 2 L18 16 L12 13 L6 16 Z M3 13 L1 21 L7 18 M21 13 L23 21 L17 18",
	starbase: "M12 3 L21 12 L12 21 L3 12 Z M12 8 V16 M8 12 H16",
	war: "M4 20 L16 8 M20 4 L13 11 M9 15 L13 19 M20 4 H15 M20 4 V9",
	"job-civilian": "M12 3 A3.5 3.5 0 1 0 12 10 A3.5 3.5 0 1 0 12 3 M5 21 V17 C5 14 8 12.5 12 12.5 C16 12.5 19 14 19 17 V21 Z",
	"job-farmer": "M12 21 V8 M12 8 C9 8 8 6 8 4 C10 4 12 5 12 8 C12 5 14 4 16 4 C16 6 15 8 12 8 M12 13 C9 13 8 11 8 9 M12 13 C15 13 16 11 16 9 M12 18 C9 18 8 16 8 14 M12 18 C15 18 16 16 16 14",
	"job-miner": "M4 9 Q12 2 20 9 M12 5.5 L8 21",
	"job-technician": "M14.5 4.5 A4 4 0 0 0 10 10 L4 16 A1.4 1.4 0 0 0 8 20 L14 14 A4 4 0 0 0 19.5 9.5 L16.5 10.5 L13.5 7.5 Z",
	"job-clerk": "M4 10 H20 V20 H4 Z M7 10 V6 H17 V10 M8 14 H10 M14 14 H16 M8 17 H16",
	"job-artisan": "M12 3 A9 9 0 1 0 12 21 C13.5 21 14 20 13.5 18.5 C13 17 14 16 15.5 16 H18 A3 3 0 0 0 21 13 A9 9 0 0 0 12 3 Z M7.5 11 h.01 M10 7 h.01 M15 7.5 h.01",
	"job-metallurgist": "M3 7 H16 C16 10 18 11 21 11 V12 H16 C15 14 14 15 14 17 H10 C10 15 9 14 7 13 C5 12 3 10 3 7 Z M8 21 H16 M10 17 V21 M14 17 V21",
	"job-researcher-physics": "M5.6 5.6 A9 3.5 45 1 1 18.4 18.4 A9 3.5 45 1 1 5.6 5.6 M5.6 18.4 A9 3.5 -45 1 1 18.4 5.6 A9 3.5 -45 1 1 5.6 18.4 M12 12 h.01",
	"job-researcher-society": "M8 3 C8 8 16 8 16 12 C16 16 8 16 8 21 M16 3 C16 8 8 8 8 12 C8 16 16 16 16 21 M9.5 6 H14.5 M9.5 18 H14.5",
	"job-researcher-engineering": "M12 3 V5 M12 5 A2 2 0 1 0 12 9 A2 2 0 1 0 12 5 M10.8 8.6 L5 21 M13.2 8.6 L19 21 M7 16.5 H17",
	"job-trader": "M12 3 V21 M8 21 H16 M4 7 H20 M4 7 L1.5 13 A2.5 2 0 0 0 6.5 13 L4 7 M20 7 L17.5 13 A2.5 2 0 0 0 22.5 13 L20 7",
	"job-bureaucrat": "M6 4 H15 L18 7 V20 H6 Z M15 4 V7 H18 M9 11 H15 M9 14 H15 M9 17 H13",
	"job-entertainer": "M9 18 V5 L19 3 V16 M9 18 A2.5 2.5 0 1 1 4 18 A2.5 2.5 0 1 1 9 18 M19 16 A2.5 2.5 0 1 1 14 16 A2.5 2.5 0 1 1 19 16 M9 9 L19 7",
	"job-soldier": "M14.5 17.5 L3 6 V3 H6 L17.5 14.5 M13 19 L19 13 M16 16 L20 20 M19 21 L21 19",
	"job-politician": "M3 18 L5 8 L9.5 12 L12 5 L14.5 12 L19 8 L21 18 Z M3 21 H21",
	"job-roboticist": "M6 8 H18 V18 H6 Z M12 8 V4 M12 3 h.01 M9.5 12 h.01 M14.5 12 h.01 M9 15 H15 M4 12 V14 M20 12 V14",
	"job-colonist": "M3 20 L12 5 L21 20 Z M12 5 V2 L16 3.5 L12 5 M9.5 20 L12 15 L14.5 20",
	"job-healthcare": "M9 3 H15 V9 H21 V15 H15 V21 H9 V15 H3 V9 H9 Z",
	"job-enforcer": "M12 3 L19 6 V11 C19 16 16 19.5 12 21 C8 19.5 5 16 5 11 V6 Z M12 8 L13.2 11 H16 L13.8 13 L14.7 16 L12 14.2 L9.3 16 L10.2 13 L8 11 H10.8 Z",
	"job-telepath": "M2 12 C5 7 9 5 12 5 C15 5 19 7 22 12 C19 17 15 19 12 19 C9 19 5 17 2 12 Z M12 9 A3 3 0 1 0 12 15 A3 3 0 1 0 12 9",
	"job-culture-worker": "M12 6 C9 4 5 4 3 5 V19 C5 18 9 18 12 20 C15 18 19 18 21 19 V5 C19 4 15 4 12 6 Z M12 6 V20",
	"job-criminal": "M3 9 C6 7 18 7 21 9 C21 13 18 15 15 13 C13.5 12 10.5 12 9 13 C6 15 3 13 3 9 Z M7 10.5 h.01 M17 10.5 h.01",
	"job-deviant-drone": "M12 3 L22 20 H2 Z M12 9 V14 M12 17 h.01",
	"job-corrupt-drone": "M9 7 A3 3 0 0 1 15 7 M7 9 H17 V15 A5 5 0 0 1 7 15 Z M12 9 V20 M3 11 L7 12 M21 11 L17 12 M3 18 L7 16 M21 18 L17 16",
	"job-resort-worker": "M4 4 H20 L12 13 Z M12 13 V20 M8 20 H16 M15 4 L18 1",
	"job-slave-overseer": "M8.5 13.5 L6 16 A3 3 0 0 1 2 12 L4.5 9.5 A3 3 0 0 1 8.5 9.5 M15.5 10.5 L18 8 A3 3 0 0 1 22 12 L19.5 14.5 A3 3 0 0 1 15.5 14.5 M9 15 L15 9",
	"job-augmentor": "M18 2 L22 6 M20 4 L14 10 M17 7 L7 17 L4 17 L4 20 L7 20 L7 17 M10 10 L14 14 M12 8 L16 12 M2 22 L4 20",
	"job-identity-designer": "M12 3 A4 4 0 1 0 12 11 A4 4 0 1 0 12 3 M4 21 C4 16 8 14 12 14 C14 14 15.5 14.5 17 15.5 M16 21 L21 16 L19 14 L14 19 Z",
}

const RESOURCE_ICONS = new Set<string>([
	"energy",
	"minerals",
	"food",
	"alloys",
	"consumer-goods",
	"unity",
	"influence",
	"trade",
	"physics",
	"society",
	"engineering",
	"amenities",
	"stability",
	"pops",
])
const STRATEGIC_ALIASES: Record<
	string,
	keyof typeof uiStarreach.icon.strategic
> = {
	"exotic-gases": "exotic-gases",
	gas: "exotic-gases",
	"rare-crystals": "rare-crystals",
	crystal: "rare-crystals",
	"volatile-motes": "volatile-motes",
	mote: "volatile-motes",
	zro: "zro",
	"dark-matter": "dark-matter",
	"dark-matter-deposit": "dark-matter",
	nanites: "nanites",
	"harvester-nanites": "nanites",
	"living-metal": "living-metal",
	"living-metal-deposit": "living-metal",
	betharian: "betharian",
	"betharian-deposit": "betharian",
}
const TRAILING_AMOUNT = /-(\d+)$/
const HABITAT_PREFIX = "hab-"

function forResource(id: string): ResourceIconId | null {
	return RESOURCE_ICONS.has(id) ? (id as ResourceIconId) : null
}

function forDeposit({ id }: DepositParams): DepositIcon {
	const match = TRAILING_AMOUNT.exec(id)
	const stem = (match === null ? id : id.slice(0, match.index)).replace(
		HABITAT_PREFIX,
		"",
	)
	const amount = match === null ? 1 : Number(match[1])
	const resource = forResource(stem)
	if (resource !== null) return { icon: resource, tint: "", amount }
	const strategic = STRATEGIC_ALIASES[stem]
	if (strategic === "exotic-gases" || stem === "nebular-gas")
		return {
			icon: "nebular-gas",
			tint: uiStarreach.map.yieldColors["nebular-gas"],
			amount,
		}
	if (strategic !== undefined)
		return {
			icon: "strategic",
			tint: uiStarreach.icon.strategic[strategic],
			amount,
		}
	return { icon: "deposit", tint: "", amount }
}

function forFeature({ sign }: FeatureParams): IconId {
	if (sign > 0) return "feature-positive"
	return sign < 0 ? "feature-negative" : "feature-mixed"
}

function yieldIcon(key: string) {
	switch (key) {
		case "settled": return { icon: key, color: uiStarreach.map.colonyTint } as const
		case "unsettled": return { icon: key, color: uiStarreach.map.yieldColors.food } as const
		case "pre-ftl": return { icon: key, color: uiStarreach.map.depositTint } as const
		case "nebula": return { icon: key, color: uiStarreach.scene.nebulaTint } as const
		case "terraform": return { icon: "unsettled", color: uiStarreach.map.terraformTint } as const
		case "archaeology": return { icon: key, color: uiStarreach.map.yieldColors.engineering } as const
		case "anomaly": return { icon: key, color: uiStarreach.map.yieldColors.energy } as const
		case "archaeology-done": return { icon: "archaeology", color: uiStarreach.map.finishedSiteColor } as const
		case "anomaly-done": return { icon: "anomaly", color: uiStarreach.map.finishedSiteColor } as const
		case "enclave": return { icon: key, color: uiStarreach.map.yieldColors.physics } as const
		case "wormhole": return { icon: key, color: uiStarreach.map.yieldColors["dark-flux"] } as const
	}
	const palette = uiStarreach.map.yieldColors
	if (STRATEGIC_ALIASES[key] === "exotic-gases")
		return { icon: "nebular-gas" as const, color: palette["nebular-gas"] }
	if (Object.hasOwn(palette, key)) {
		const icon = key as keyof typeof palette
		return { icon, color: palette[icon] }
	}
	return {
		icon: forResource(key) ?? ("strategic" as const),
		color: uiStarreach.map.depositTint,
	}
}

function yieldRow({ amounts, plain }: YieldRowParams) {
	const {
		yieldGapPx: gap,
		yieldIconPx: size,
		yieldTextPx: font,
	} = uiStarreach.map
	let width = gap
	const items = []
	for (const [key, amount] of amounts) {
		if (amount <= 0) continue
		const value = plain.includes(key) ? "" : String(Number(amount.toFixed(2)))
		const digits = Math.ceil(value.length * font * 0.62)
		items.push({
			...yieldIcon(key),
			key,
			value,
			x: width,
			center: width + size + 1 + digits / 2,
		})
		width += size + 1 + digits + gap
	}
	return { items, width: items.length ? width : 0 }
}

function forJob(id: string): IconId | null {
	const icon = `job-${id.replaceAll(":", "-")}`
	return icon in ICON_PATHS ? (icon as IconId) : null
}

function fleetIcon(role: import("@/model/starreach/fleets/types").FleetRole) {
	return role === "colony" ? "colony-ship" : role
}

export const ICONS = {
	fleetIcon,
	forJob,
	yieldIcon,
	yieldRow,
	PATHS: ICON_PATHS,
	forResource,
	forDeposit,
	forFeature,
}
