import { GRAY_GOO } from "@/model/starreach/actors/crisis/gray-goo"
import { CRISIS_PATH } from "@/model/starreach/crisis-paths"
import { NOMAD_RAID_HOOK } from "@/model/starreach/nomads/contracts/kinds/raid"
import { RAIDS } from "@/model/starreach/actors/marauders/raids"
import type { BombardedRun } from "@/model/starreach/bombarded/types"

function run({ state, hits }: BombardedRun): void {
	for (const { colony, bomber } of hits) {
		GRAY_GOO.bombarded({ state, colony, bomber }) // events/gray_goo_events.txt:282 graygoo.2
		RAIDS.bombarded({ state, colony, bomber }) // events/marauder_events.txt:5330 marauder.103
		CRISIS_PATH.bombarded({ state, colony, bomber }) // events/infernals_crisis_events.txt:1540 infernals.2005
		NOMAD_RAID_HOOK.bombarded({ state, colony, bomber }) // events/nomads_events_1.txt:11555 nomads.3015
	}
}

export const BOMBARDED = { run }
