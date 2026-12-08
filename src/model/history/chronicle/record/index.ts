import { CHRONICLE_LOG } from "@/model/history/chronicle/log"
import type {
	BuildChronicleRecordParams,
	WarPair,
} from "@/model/history/chronicle/record/types"
import { DATE } from "@/model/history/earth/date"
import { PROCEDURAL_RECORD } from "@/model/history/record/procedural"
import { RECORD_ROUTES } from "@/model/history/record/routes"
import { PROVINCE_STATUS } from "@/model/history/record/status"
import type {
	DiplomacyEventRecord,
	HistoryRecord,
	NationEventLog,
	NationIdentity,
	ProvinceEventLog,
	WarRecord,
} from "@/model/history/record/types"
import { GOVERNMENT_CATALOG } from "@/model/society/government"
import { NAMES } from "@/model/society/language/names"

function build({
	chronicle,
	world,
	endYear,
	yearOffset,
}: BuildChronicleRecordParams): HistoryRecord {
	const { log, graph } = chronicle
	const provinces = world.provinces
	const provinceCount = provinces?.count ?? 0
	const names = NAMES.createWorldNames(world)
	const partitions = PROCEDURAL_RECORD.partitions({ world, names })
	const timeOf = (year: number) => (year + yearOffset) * DATE.historyYearMs
	const baseStatus = PROVINCE_STATUS.initial({
		desolate: provinces?.desolate ?? new Uint8Array(0),
		sovereign: new Int32Array(provinceCount).fill(-1),
		migrationWave: world.population?.migrationWave,
		settlementWave: world.population?.settlementWave,
	})
	const provinceEvents = new Map<number, ProvinceEventLog>()
	for (let province = 0; province < provinceCount; province++)
		provinceEvents.set(province, {
			base: {
				status: baseStatus[province],
				ownerId: -1,
				controllerId: -1,
				parentId: -1,
				cultureId: partitions.provinceCulture[province],
				cultureBlendSecondaryId:
					partitions.provinceCultureBlendSecondary[province],
				religionId: partitions.provinceReligion[province],
				inHolyRomanEmpire: false,
			},
			events: [],
		})
	const seats: number[] = []
	const governments: number[] = []
	const births: number[] = []
	const deaths: number[] = []
	const nationEvents: NationEventLog[] = []
	const wars: WarRecord[] = []
	const diplomacy: DiplomacyEventRecord[] = []
	const open = new Map<number, WarPair>()
	const owned = new Uint8Array(provinceCount)
	const diplomacyEvent = (
		timeMs: number,
		kind: string,
		firstId: number,
		secondId: number,
		subjectType: string | null,
	) => diplomacy.push({ timeMs, kind, firstId, secondId, subjectType })
	for (let index = 0; index < log.kinds.length; index++) {
		const date = log.dates[index]
		if (date > endYear) break
		const event = CHRONICLE_LOG.eventAt({ log, index })
		const timeMs = timeOf(date)
		const { a, b, c } = event
		switch (event.kind) {
			case "birth":
				seats[a] = b
				governments[a] = c
				births[a] = timeMs
				deaths[a] = Number.POSITIVE_INFINITY
				nationEvents[a] = {
					base: {
						reforms: [],
						capitalProvinceId: b,
						initialGovernment: GOVERNMENT_CATALOG.types[c] ?? "",
					},
					events: [],
				}
				break
			case "death":
				deaths[a] = timeMs
				break
			case "owner": {
				const entry = provinceEvents.get(a)
				if (!entry) break
				entry.events.push({
					timeMs,
					kind: "owner",
					payload: { nationId: c },
					comment: null,
				})
				if (!owned[a]) {
					owned[a] = 1
					entry.events.push({
						timeMs,
						kind: "status",
						payload: { status: PROVINCE_STATUS.code.state },
						comment: null,
					})
				}
				break
			}
			case "government":
				nationEvents[a]?.events.push({
					timeMs,
					kind: "governmentChange",
					payload: { governmentType: GOVERNMENT_CATALOG.types[b] ?? "" },
					comment: null,
				})
				break
			case "alliance-start":
				diplomacyEvent(timeMs, "allianceStart", a, b, null)
				break
			case "alliance-end":
				diplomacyEvent(timeMs, "allianceEnd", a, b, null)
				break
			case "vassal-start":
				diplomacyEvent(timeMs, "vassalStart", b, a, "vassal")
				break
			case "vassal-end":
				diplomacyEvent(timeMs, "vassalEnd", b, a, "vassal")
				break
			case "colony-start":
				diplomacyEvent(timeMs, "dependencyStart", b, a, "colony")
				break
			case "colony-end":
				diplomacyEvent(timeMs, "dependencyEnd", b, a, "colony")
				break
			case "war-start":
				open.set(wars.length, { attacker: a, defender: b, start: timeMs })
				wars.push({
					id: wars.length,
					name: `War of ${names.nation(seats[a])} and ${names.nation(seats[b])}`,
					casusBelli: "",
					warGoalType: "",
					warGoalId: -1,
					warGoalProvinceId: -1,
					rebel: false,
					events: [
						{
							timeMs,
							nationId: a,
							kind: "warStart",
							side: "attacker",
							comment: null,
						},
						{
							timeMs,
							nationId: b,
							kind: "warStart",
							side: "defender",
							comment: null,
						},
					],
					battles: [],
					sieges: [],
					mobilization: [],
					warScore: null,
				})
				break
			case "war-end": {
				const id = wars.length - 1
				const war = wars[id]
				const pair = open.get(id)
				if (!war || !pair) break
				open.delete(id)
				const outcome = CHRONICLE_LOG.outcomes[c]
				war.events.push(
					{
						timeMs,
						nationId: pair.attacker,
						kind: "warEnd",
						side: "attacker",
						comment: outcome,
					},
					{
						timeMs,
						nationId: pair.defender,
						kind: "warEnd",
						side: "defender",
						comment: outcome,
					},
				)
				break
			}
			default:
				break
		}
	}
	let firstLand = Number.POSITIVE_INFINITY
	for (let p = 0; p < graph.count; p++)
		if (chronicle.statehoodYear[p] <= endYear)
			firstLand = Math.min(firstLand, chronicle.statehoodYear[p])
	const minTimeMs = timeOf(Number.isFinite(firstLand) ? firstLand : endYear)
	const colors = provinces?.colors ?? new Float32Array(0)
	const nations: NationIdentity[] = seats.map(
		(seat, id): NationIdentity => ({
			id,
			name: names.nation(seat),
			color: PROCEDURAL_RECORD.pastelNationColor({ colors, id: seat }),
			birthTimeMs: births[id],
			deathTimeMs: deaths[id],
			isRebel: false,
			tag: null,
		}),
	)
	return {
		origin: "procedural",
		pipeline: "chronicle",
		minTimeMs,
		maxTimeMs: timeOf(endYear),
		nations,
		cultures: partitions.cultureRows,
		heritageOfCulture: partitions.heritageOfCulture,
		religions: partitions.religionRows,
		events: {
			provinceEvents,
			nationEvents,
			wars,
			diplomacy,
			organizationEvents: [],
			censuses: [],
			roads: RECORD_ROUTES.create(),
			titleEvents: [],
			raids: [],
		},
		titles: null,
		marketGraph: null,
	}
}

export const CHRONICLE_RECORD = { build }
