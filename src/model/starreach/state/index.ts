import { RNG } from "@/model/shared/random/rng"
import type { SharedRng } from "@/model/shared/random/rng"
import { DEPOSITS } from "@/model/starreach/generation/deposits"
import { PLANET_FEATURES } from "@/model/starreach/generation/features"
import { SYSTEM_TEMPLATES } from "@/model/starreach/generation/systems"
import { HISTORY_RECORDS } from "@/model/starreach/history/records"
import { KNOWLEDGE } from "@/model/starreach/knowledge"
import { SECTOR_RECORDS } from "@/model/starreach/sectors/records"
import type {
	ByteReader,
	ByteWriter,
	CreateEmptyParams,
	EnsureCapacityParams,
	GameState,
	ReadValueParams,
	StateRecord,
	StateRngParams,
	StateTypedArray,
	StateValue,
	WriteBytesParams,
	WriteValueParams,
} from "@/model/starreach/state/types"

const RNG_MODULUS = 2147483647
const RNG_MULTIPLIER = 16807
const INITIAL_CAPACITY = 1 << 16

const TAG_NULL = 0
const TAG_FALSE = 1
const TAG_TRUE = 2
const TAG_NUMBER = 3
const TAG_STRING = 4
const TAG_ARRAY = 5
const TAG_RECORD = 6
const TAG_TYPED = 7
const TAG_UNDEFINED = 8

const TYPED_CONSTRUCTORS = [
	Int8Array,
	Uint8Array,
	Int16Array,
	Uint16Array,
	Int32Array,
	Uint32Array,
	Float32Array,
	Float64Array,
] as const

const FNV_OFFSET = 2166136261
const FNV_PRIME = 16777619

const encoder = new TextEncoder()
const decoder = new TextDecoder()

function ensureCapacity({ writer, extra }: EnsureCapacityParams): void {
	const needed = writer.length + extra
	if (needed <= writer.bytes.length) return
	let capacity = writer.bytes.length
	while (capacity < needed) capacity *= 2
	const grown = new Uint8Array(capacity)
	grown.set(writer.bytes.subarray(0, writer.length))
	writer.bytes = grown
	writer.view = new DataView(grown.buffer)
}

function writeBytes({ writer, source }: WriteBytesParams): void {
	ensureCapacity({ writer, extra: source.length })
	writer.bytes.set(source, writer.length)
	writer.length += source.length
}

function writeByte(writer: ByteWriter, value: number): void {
	ensureCapacity({ writer, extra: 1 })
	writer.view.setUint8(writer.length, value)
	writer.length += 1
}

function writeUint32(writer: ByteWriter, value: number): void {
	ensureCapacity({ writer, extra: 4 })
	writer.view.setUint32(writer.length, value, true)
	writer.length += 4
}

function writeFloat64(writer: ByteWriter, value: number): void {
	ensureCapacity({ writer, extra: 8 })
	writer.view.setFloat64(writer.length, value, true)
	writer.length += 8
}

function writeString(writer: ByteWriter, value: string): void {
	const encoded = encoder.encode(value)
	writeUint32(writer, encoded.length)
	writeBytes({ writer, source: encoded })
}

function typedKind(value: StateTypedArray): number {
	const kind = TYPED_CONSTRUCTORS.findIndex((ctor) => value.constructor === ctor)
	if (kind < 0) throw new Error("unsupported typed array in state")
	return kind
}

function writeValue({ writer, value }: WriteValueParams): void {
	if (value === null) return writeByte(writer, TAG_NULL)
	if (value === undefined) return writeByte(writer, TAG_UNDEFINED)
	if (value === true) return writeByte(writer, TAG_TRUE)
	if (value === false) return writeByte(writer, TAG_FALSE)
	if (typeof value === "number") {
		writeByte(writer, TAG_NUMBER)
		return writeFloat64(writer, value)
	}
	if (typeof value === "string") {
		writeByte(writer, TAG_STRING)
		return writeString(writer, value)
	}
	if (Array.isArray(value)) {
		writeByte(writer, TAG_ARRAY)
		writeUint32(writer, value.length)
		for (const item of value) writeValue({ writer, value: item })
		return
	}
	if (ArrayBuffer.isView(value)) {
		const typed = value as StateTypedArray
		writeByte(writer, TAG_TYPED)
		writeByte(writer, typedKind(typed))
		writeUint32(writer, typed.byteLength)
		writeBytes({
			writer,
			source: new Uint8Array(typed.buffer, typed.byteOffset, typed.byteLength),
		})
		return
	}
	const record = value as StateRecord
	const keys = Object.keys(record).sort()
	writeByte(writer, TAG_RECORD)
	writeUint32(writer, keys.length)
	for (const key of keys) {
		writeString(writer, key)
		writeValue({ writer, value: record[key] })
	}
}

function readUint32(reader: ByteReader): number {
	const value = reader.view.getUint32(reader.offset, true)
	reader.offset += 4
	return value
}

function readString(reader: ByteReader): string {
	const length = readUint32(reader)
	const text = decoder.decode(
		reader.bytes.subarray(reader.offset, reader.offset + length),
	)
	reader.offset += length
	return text
}

function readValue({ reader }: ReadValueParams): StateValue {
	const tag = reader.view.getUint8(reader.offset)
	reader.offset += 1
	switch (tag) {
		case TAG_NULL:
			return null
		case TAG_UNDEFINED:
			return undefined
		case TAG_FALSE:
			return false
		case TAG_TRUE:
			return true
		case TAG_NUMBER: {
			const value = reader.view.getFloat64(reader.offset, true)
			reader.offset += 8
			return value
		}
		case TAG_STRING:
			return readString(reader)
		case TAG_ARRAY: {
			const length = readUint32(reader)
			const items: StateValue[] = new Array(length)
			for (let i = 0; i < length; i++) items[i] = readValue({ reader })
			return items
		}
		case TAG_TYPED: {
			const kind = reader.view.getUint8(reader.offset)
			reader.offset += 1
			const byteLength = readUint32(reader)
			const copy = reader.bytes.slice(reader.offset, reader.offset + byteLength)
			reader.offset += byteLength
			const Ctor = TYPED_CONSTRUCTORS[kind]
			if (Ctor === undefined) throw new Error("corrupt state buffer")
			return new Ctor(copy.buffer)
		}
		case TAG_RECORD: {
			const count = readUint32(reader)
			const record: StateRecord = {}
			for (let i = 0; i < count; i++) {
				const key = readString(reader)
				record[key] = readValue({ reader })
			}
			return record
		}
		default:
			throw new Error("corrupt state buffer")
	}
}

function encode(state: GameState): Uint8Array {
	const bytes = new Uint8Array(INITIAL_CAPACITY)
	const writer: ByteWriter = {
		bytes,
		view: new DataView(bytes.buffer),
		length: 0,
	}
	writeValue({ writer, value: state })
	return writer.bytes.subarray(0, writer.length)
}

function createEmpty({ seed }: CreateEmptyParams): GameState {
	const seeded = RNG.makeRng(RNG.seedStringToNumber(seed))
	return {
		seed,
		day: 0,
		rng: new Uint32Array([Math.floor(seeded() * (RNG_MODULUS - 2)) + 1]),
		log: [],
		species: [],
		governments: [],
		leaders: [],
		empireTypes: [],
		galaxy: {
			shape: "",
			systemCount: 0,
			radius: 0,
			positions: new Float32Array(0),
			laneCount: 0,
			lanes: new Int32Array(0),
			laneAdjOffset: new Int32Array(0),
			laneAdjList: new Int32Array(0),
			partitionOf: new Int32Array(0),
			homes: new Int32Array(0),
			systemOwner: new Int32Array(0),
			empireNames: [],
			empireColors: new Float32Array(0),
		},
		stockpiles: [],
		colonies: [],
		techs: [],
		research: [],
		designs: [],
		rights: [],
		worlds: {
			...SYSTEM_TEMPLATES.empty(),
			deposits: DEPOSITS.empty(),
			features: PLANET_FEATURES.empty(),
		},
		knowledge: KNOWLEDGE.empty(),
		territory: { projects: [], outposts: [], stations: [], occupied: [] },
		claims: [],
		fleets: { nextFleet: 0, nextShip: 0, fleets: [], yards: [] },
		combat: { hostilities: [], fought: [] },
		armies: { nextArmy: 0, armies: [], recruits: [], planets: [], ledger: [] },
		focus: [],
		flags: [],
		composition: { profiles: [] },
		starbases: { bases: [], rings: [] }, // M33
		sectors: SECTOR_RECORDS.empty({ systemCount: 0 }),
		traditions: [],
		policies: [],
		edicts: [],
		factions: [],
		council: [],
		market: { galactic: {}, internal: [], listed: [], ledgers: [] },
		subjects: [],
		revolts: { active: [], holdings: [], cooldowns: [], pending: [], records: [] },
		shortages: { active: [], records: [], defaults: [] },
		situations: { active: [], records: [], nextId: 0, applied: [], seen: {}, fired: [], pulses: {}, counters: {}, later: [] }, // M22, M26
		lcluster: { outcome: "empty", opened: false, opener: -1, gates: [], nexus: -1, activated: [], activations: [], nextGateDay: -1, hooks: [], empires: [] }, // M25
		espionage: { intel: new Float64Array(0), networks: [], operations: [], records: [] },
		modification: { projects: [], hybrids: [], history: [] },
		robots: { flesh: [], uprisings: [] },
		megastructures: { nextSite: 0, sites: [], overclocks: [], cooldowns: [] }, // M47
		terraform: { projects: [] },
		refugees: { pending: [], flows: [] },
		events: { work: {}, claims: {}, surveys: [], nextChain: 0, chains: [], records: [], modifiers: [], rolled: new Uint8Array(0), pity: {}, contacted: [] },
		relics: { holdings: [], records: [], precursors: [] }, // M29b
		branchOffices: { nextOffice: 0, offices: [], cooldowns: [] }, // M31
		apocalypse: { shots: [], orders: [], cooldowns: [], bodyModifiers: [], razed: [], doomsday: [], projects: [] }, // M32
		artifacts: [],
		shroud: [],
		auras: { systems: {}, recent: {}, due: [], serenity: {}, favors: {}, surges: 0, spread: 0, vanished: 0, spawned: 0 }, // M46f
		originFlags: [], // M20c
		originChains: { timers: [], expiries: [], holdings: [], ringColonies: [], fired: {} }, // ORIGINS24
		paragons: { timers: [], legends: [], taken: [], dismissed: [], negative: {}, cooldownUntil: {}, nextLottery: {}, rolledGates: [], skrandFound: false, nextFollowup: {}, nextAzaryn: {}, rolledPresapients: [], beholderFound: false, azarynFound: false, exakeides: { empire: -1, system: -1, sites: [], crashed: false, visited: 0 }, legendaryOrigin: [] }, // M42, M42b
		crisisPaths: { records: [], queen: { stage: 0, radius: 0, storm: [], doomStart: -1, doom: 0, doomStage: 0, nextHit: -1, fogged: false, victorious: false, warDeclared: false, buffed: false } }, // M41
		actors: { midGameStart: 0, endGameStart: 0, records: [], primitives: [], classes: [], bypasses: [], crisis: { empire: -1, type: "", spawnDay: -1, nextReinforce: -1, defeated: false, taken: [], garrison: [], roamers: [], factory: -1 }, midCrises: [], clans: [], raids: [], marauderFlags: [], mercenaries: [], khan: { status: "none", record: { empire: -1, type: "khan", spawnDay: -1, nextReinforce: -1, defeated: false, taken: [], garrison: [], roamers: [], factory: -1 }, defeats: 0, fleet: -1, startDay: -1, diesDay: -1, returnDay: -1, splinterDay: -1, noDieUntil: -1, nextAuxiliary: -1, satraps: [] }, warInHeaven: { status: "idle", first: -1, rival: -1, noWarsUntil: -1, timerUntil: -1, sides: [] }, fauna: { sites: [], fleets: [], travels: [], provoked: [], crystalsSplit: 0, nextDecade: 0 }, enclaves: { deals: [], contracts: [], nextContract: 0, founded: [] }, caravaneers: { home: -1, fleets: [], contacted: [], visits: [], offers: [], timed: [], flags: [], wallets: [], galatronOwner: -1, stats: { visits: 0, contacts: 0, deals: 0, boxes: 0, spins: 0 } }, nomads: { arkships: [], waystations: [], projects: [], builds: [], contracts: [], completed: {}, blocked: [], issueAt: {}, kindsDone: {}, flags: [], supports: [], colonySupports: [], raidTracks: [], events: { recent: {}, fired: {}, downtime: {}, cargo: [] }, scanned: [], marked: [], recoveries: [], reserves: [], nextId: 0, stats: { moves: 0, strandedMoves: 0, harvests: 0, waystations: 0, modules: 0, upgrades: 0, arkships: 0, contractsIssued: 0, contractsDone: 0, contractsLapsed: 0, contractsByKind: {}, unbuiltOptions: {} } } },
		bio: { critters: [], fleetCooldowns: [], empireCooldowns: [], captured: { common: 0, rare: 0, epic: 0, exceptional: 0 }, expired: 0 }, // M35
		archive: { empires: [], stats: { found: 0, sold: 0, swapped: 0, unlocks: 0, energyFromSales: 0 } }, // M39
		creatures: { empires: [], stats: { hatched: 0, culled: 0, grown: 0, mutationsFitted: 0, uniqueUnlocks: 0, designs: 0 } }, // M39
		voidworms: { empire: -1, systems: [], phase: "dormant", elapsedMonths: 0, nextCrisisRespawn: -1, ships: [], victims: [], immune: [], stagesSeen: {}, frenzied: [], cutholoids: [], nextCutholoidCheck: 0, stats: { crisisStartDay: -1, crisisEndDay: -1, popsKilled: 0, shipsKilled: 0, bombardments: 0, peakShipUnits: 0, nymphsFromBombardment: 0, nestsLost: 0, plaguesCompleted: 0, cutholoidsSpawned: 0, cutholoidsKilled: 0, frenziedWaves: 0 } }, // M39b
		evopred: { records: [], biospheres: [], harvested: [], blockers: [], apex: [], warsSeen: 0, hive: { projects: [], next: [] } }, // M36
		mutation: { offers: [], declined: [] }, // M36
		unplugged: { civilWar: [], aftermath: [], created: false, core: -1, coreBody: -1, region: [], tombs: [], carriers: [], targets: { maker: -1, taken: -1, creators: -1 }, homeworlds: [] }, // M45b
		history: HISTORY_RECORDS.empty(),
		score: { victoryYears: 0, winner: null, crisisKills: {}, latest: [], history: [] },
		wars: { nextId: 0, active: [], records: [], truces: [], humiliations: [], eliminated: [] },
		relations: {
			contact: new Uint8Array(0),
			closed: new Uint8Array(0),
			distance: new Int16Array(0),
			range: new Float64Array(0),
			strength: new Float64Array(0),
			trust: new Float64Array(0),
			threat: new Float64Array(0),
			relations: [],
			opinions: [],
			envoys: [],
			personalities: [],
			priority: new Uint8Array(0),
			priorityDay: new Int32Array(0),
		},
		federations: { nextId: 0, list: [] },
		community: {
			formed: false,
			formedDay: 0,
			members: [],
			council: [],
			active: [],
			queue: [],
			floor: null,
			nextSessionDay: 0,
			emergencies: [],
			sessions: 0,
			vetoed: [],
			history: [],
			flags: [],
			weightEffects: [],
			departures: [],
			vetoes: [],
			categoryUses: [],
			breaches: [],
			declarations: [],
			globalFlags: [],
			councilSize: 0,
			councilVeto: false,
			permanent: [],
			ranking: [],
			denounced: [],
			immune: -1,
			custodian: { empire: -1, since: 0, termEnd: -1, extended: false },
			emperor: { empire: -1, since: 0, authority: 0, charter: -1, backup: null, exitsDone: false },
			favors: [],
			stalled: [],
			warCursor: 0,
			paxPending: false,
			warsSeen: 0,
			focusActive: [],
			focusDone: [],
			formation: { begun: false, failed: false, voteDay: -1, retryDay: -1, inviteDay: -1, ayes: [], nays: [] },
			revision: 0,
		},
	}
}

function rng({ state }: StateRngParams): SharedRng {
	return RNG.fromSource({
		random: () => {
			const next = (state.rng[0] * RNG_MULTIPLIER) % RNG_MODULUS
			state.rng[0] = next
			return (next - 1) / (RNG_MODULUS - 1)
		},
		nonPositiveWeightBehavior: "undefined",
	})
}

function hash(state: GameState): number {
	const bytes = encode(state)
	let h = FNV_OFFSET
	for (let i = 0; i < bytes.length; i++) {
		h ^= bytes[i]
		h = Math.imul(h, FNV_PRIME)
	}
	return h >>> 0
}

function serialize(state: GameState): ArrayBuffer {
	const bytes = encode(state)
	const out = new ArrayBuffer(bytes.length)
	new Uint8Array(out).set(bytes)
	return out
}

function deserialize(buffer: ArrayBuffer): GameState {
	const bytes = new Uint8Array(buffer)
	const reader: ByteReader = {
		bytes,
		view: new DataView(buffer),
		offset: 0,
	}
	return readValue({ reader }) as GameState
}

export const STATE = {
	createEmpty,
	rng,
	hash,
	serialize,
	deserialize,
}
