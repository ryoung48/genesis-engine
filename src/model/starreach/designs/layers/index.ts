import type { DesignStats } from "@/model/starreach/designs/stats/types"
import type { Hardening, HitParams, Layers, PassParams } from "@/model/starreach/designs/layers/types"

const NO_HARDENING: Hardening = { shield: 0, armor: 0 }

function pass({ layer, layers, incoming, multiplier: base, penetration, hardening }: PassParams): number {
	const multiplier = base * (1 - hardening)
	const passed = incoming * penetration
	const absorbed = incoming - passed
	const needed = absorbed * multiplier
	if (needed <= layers[layer]) {
		layers[layer] -= needed
		return passed
	}
	const overflow = multiplier > 0 ? (needed - layers[layer]) / multiplier : absorbed
	layers[layer] = 0
	return passed + overflow
}

function hit({ layers, weapon, damage, hardening }: HitParams): void {
	const afterShield = pass({
		layer: "shield",
		layers,
		incoming: damage,
		multiplier: weapon.shieldDamage,
		penetration: weapon.shieldPenetration,
		hardening: hardening.shield,
	})
	const afterArmor = pass({
		layer: "armor",
		layers,
		incoming: afterShield,
		multiplier: weapon.armorDamage,
		penetration: weapon.armorPenetration,
		hardening: hardening.armor,
	})
	layers.hull = Math.max(0, layers.hull - afterArmor * weapon.hullDamage)
}

function of(stats: DesignStats): Layers {
	return { shield: stats.shield, armor: stats.armor, hull: stats.hull }
}

export const DESIGN_LAYERS = { NO_HARDENING, hit, of }
