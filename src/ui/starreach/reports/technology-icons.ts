import {
	mdiAccountGroup, mdiAccountStar, mdiAirplane, mdiAlien, mdiAnvil,
	mdiAtom, mdiBank, mdiBarley, mdiBiohazard, mdiBookOpenVariant, mdiBrain, mdiBug, mdiBullet,
	mdiTank, mdiCastle, mdiChartLine, mdiChip, mdiCity, mdiCloud, mdiCog,
	mdiCompass, mdiCreation, mdiDna, mdiEarth, mdiEye, mdiFactory, mdiFlask,
	mdiFoodApple, mdiGate, mdiHandshake, mdiHeartPulse, mdiHexagonMultiple, mdiHomeCity,
	mdiInfinity, mdiLaserPointer, mdiLeaf, mdiLightningBolt, mdiLock, mdiLockOpen,
	mdiMagnet, mdiMicroscope, mdiMine, mdiMolecule, mdiOrbit, mdiPickaxe, mdiRadar,
	mdiRadioactive, mdiRobot, mdiRocket, mdiScaleBalance, mdiShield,
	mdiShipWheel, mdiShovel, mdiSolarPower, mdiSpaceStation, mdiStar, mdiSwordCross,
	mdiTarget, mdiTree, mdiVolcano, mdiWater,
	mdiWeatherSunny, mdiWrench,
} from "@mdi/js"
import type { Technology } from "./types"

const fields: Record<string, string> = {
	biology: mdiDna, statecraft: mdiBank, computing: mdiChip, voidcraft: mdiSpaceStation,
	particles: mdiAtom, propulsion: mdiRocket, industry: mdiFactory, field_manipulation: mdiMagnet,
	military_theory: mdiSwordCross, new_worlds: mdiEarth, materials: mdiAnvil,psionics: mdiBrain,
	archaeostudies: mdiShovel,
}

const subjects: [RegExp, string][] = [
	[/shield/, mdiShield], [/armor|hull/, mdiHexagonMultiple], [/strike-craft|bomber/, mdiAirplane],
	[/sensor|detection|scanner|tracking|sentry/, mdiRadar], [/combat-computer|computing/, mdiChip],
	[/ship-build-speed|refit|repair|build-speed/, mdiWrench], [/starbase|citadel|defense-platform|fortress/, mdiCastle],
	[/habitat|orbital-ring|station/, mdiSpaceStation], [/ring-world|orbital/, mdiOrbit],
	[/dyson|stellar-igniter/, mdiWeatherSunny], [/solar/, mdiSolarPower], [/gateway|wormhole|jump-drive/, mdiGate],
	[/laser|lance|beam/, mdiLaserPointer], [/flak|cannon|artillery|mass-driver|kinetic/, mdiTank],
	[/missile|torpedo|thruster|afterburner|explosive/, mdiRocket], [/fire-rate/, mdiBullet],
	[/reactor|fusion|fission|antimatter|zero-point/, mdiRadioactive], [/energy|lightning|arc-emitter|power-/, mdiLightningBolt],
	[/plasma|disruptor|particle/, mdiAtom], [/target|fire-control|damage|combat/, mdiTarget],
	[/fleet|navy|naval|command-limit|admiral/, mdiShipWheel], [/army|armies|troop|soldier|military/, mdiSwordCross],
	[/corvette|battleship|cruiser|destroyer|frigate|titan|arkship|juggernaut|colossus/, mdiRocket],
	[/exploration|survey/, mdiCompass], [/mining|mineral/, mdiPickaxe], [/mine|sinkhole/, mdiMine],
	[/alloy|metallurgy/, mdiAnvil], [/robot|droid|synthetic/, mdiRobot], [/assembly|automat/, mdiCog],
	[/encryption/, mdiLock], [/decryption/, mdiLockOpen], [/sapient|positronic|intelligence|-ai$|logic/, mdiBrain],
	[/cloak|precognition|telepathy|psionic/, mdiEye], [/covenant|shroud|ascension/, mdiCreation],
	[/cloning|gene-|genome|mutation|lineage/, mdiDna], [/bio-|biolog|xeno-biology/, mdiMicroscope],
	[/health|hospital|vitality|life-span/, mdiHeartPulse], [/leader|capacity-boosters/, mdiAccountStar],
	[/food/, mdiFoodApple], [/farm|crop|agri/, mdiBarley], [/wildlife|fauna|swarm/, mdiBug],
	[/volcan|pyroclastic/, mdiVolcano], [/kelp|ocean/, mdiWater], [/jungle|forest/, mdiTree],
	[/ecolog|eco-|paradise/, mdiLeaf], [/climate|terraform|adaptation|habitability|sculpting/, mdiEarth],
	[/toxic|tomb-world/, mdiBiohazard], [/gas|atmospher/, mdiCloud], [/crystal|mote|matter/, mdiMolecule],
	[/colonization|colonies|housing/, mdiHomeCity], [/urban|infrastructure|capital-|planetary-/, mdiCity],
	[/diploma|federation|relations/, mdiHandshake], [/xeno|alien/, mdiAlien], [/trade|market|productivity/, mdiChartLine],
	[/government|administration|bureaucracy/, mdiBank], [/moral|law|justice/, mdiScaleBalance],
	[/heritage|tradition|archive/, mdiBookOpenVariant], [/unity|collective|society/, mdiAccountGroup],
	[/research|science/, mdiFlask], [/archaeo|ancient/, mdiShovel], [/cosmogenesis|lathe/, mdiInfinity],
]

export function technologyIcon(tech: Technology) {
	return subjects.find(([pattern]) => pattern.test(tech.id))?.[1] ?? fields[tech.category] ?? mdiStar
}
