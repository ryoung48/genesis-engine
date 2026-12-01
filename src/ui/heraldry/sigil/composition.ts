import { HASH } from "@/model/shared/random/hash"
import { sigilExtensions } from "@/ui/heraldry/sigil/extensions"
import { sigilMotifs } from "@/ui/heraldry/sigil/motifs"
import type {
	SigilAttachParams,
	SigilCompatibilityParams,
	SigilConstructionParams,
	SigilDecorationParams,
	SigilNode,
	SigilPickParams,
	SigilPlacementParams,
	SigilReplayParams,
	SigilSampleParams,
	SigilSpawnParams,
} from "@/ui/heraldry/sigil/types"

const SIMPLICITY = { simple: 4, regular: 1, complex: 0.3 }
const MODULUS = 2147483647
const ROOTS = [
	"circle",
	"arrow",
	"cross",
	"trident",
	"triangle",
	"pole",
	"crescent",
	"star",
	"tail",
	"eagle",
	"contact",
	"gem",
	"rotator",
	"sickle",
	"lightning",
	...sigilExtensions.map((motif) => motif.id),
].map((id) => sigilMotifs.find((motif) => motif.id === id)!)
const TOUCH_BASE = ["circle", "trident", "horns", "crescent", "tail", "sickle"]
const STICK_BASE = [
	"arrow",
	"cross",
	"triangle",
	"pole",
	"star",
	"eagle",
	"bracket",
	"fire",
	"stop",
	"gem",
	"lightning",
]
const OFFSET_SHAPES = [
	"circle",
	"triangle",
	"pole",
	"crescent",
	"cross",
	"star",
	"gem",
	"sickle",
]
const MAX_NODES = 4096
const MAX_DEPTH = 128

function compatible({
	motif,
	socket,
	parent,
}: SigilCompatibilityParams): boolean {
	if (socket === "root") return motif.rootWeight > 0
	if (!motif.accepts.includes(socket)) return false
	switch (motif.id) {
		case "cross":
			return socket === "center" ? parent !== "triangle" : parent !== "cross"
		case "pole":
			return socket !== "center" || parent === "circle"
		case "lid":
			return ["circle", "horns", "triangle", "gem"].includes(parent)
		case "bracket":
			return ["cross", "arrow", "contact"].includes(parent)
		case "fire":
			return parent !== "triangle"
		case "stop":
			return !["star", "triangle", "gem"].includes(parent)
		case "gem":
			return parent !== "triangle"
		default:
			return true
	}
}

function base(id: string): "touch" | "stick" | null {
	const extension = sigilExtensions.find((motif) => motif.id === id)
	if (extension) return extension.base
	return TOUCH_BASE.includes(id)
		? "touch"
		: STICK_BASE.includes(id)
			? "stick"
			: null
}

function offset({ motif, socket, scale }: SigilPlacementParams): number {
	const extension = sigilExtensions.find((entry) => entry.id === motif.id)
	if (extension)
		return socket === "root" || socket === "center"
			? 0
			: scale * extension.placementOffset
	return socket !== "root" &&
		socket !== "center" &&
		OFFSET_SHAPES.includes(motif.id)
		? scale
		: 0
}

function construct({
	seed,
	complexity,
	root,
	attachment,
}: SigilConstructionParams): SigilNode {
	const numeric = Number(seed)
	let state =
		Number.isInteger(numeric) && numeric > 0 && numeric < MODULUS
			? numeric
			: ((HASH.keyed({ seed: 0, key: seed }) >>> 0) % (MODULUS - 1)) + 1
	let count = 0
	let depth = 0
	function random() {
		state = (state * 48271) % MODULUS
		return state / MODULUS
	}
	function chance(probability = 0.5) {
		return random() < probability
	}
	function weightedIndex(weights: readonly number[]) {
		const roll = random() * weights.reduce((sum, weight) => sum + weight, 0)
		let sum = 0
		const index = weights.findIndex((weight) => {
			sum += weight
			return roll <= sum
		})
		return index < 0 ? 0 : index
	}
	function pick({ parent, socket, base: requiredBase }: SigilPickParams) {
		const choices = (socket === "root" ? ROOTS : sigilMotifs).filter(
			(motif) => {
				const actualBase = base(motif.id)
				return (
					(!requiredBase || actualBase === requiredBase) &&
					compatible({ motif, socket, parent: parent?.motif.id ?? "" })
				)
			},
		)
		if (!choices.length)
			throw new Error(
				`No sigil shape fits ${parent?.motif.id ?? "root"}/${socket}`,
			)
		return choices[
			weightedIndex(
				choices.map((motif) =>
					socket === "root" ? motif.rootWeight : motif.weight,
				),
			)
		]
	}
	function grow(node: SigilNode) {
		return chance((1 / (node.level + 1)) ** SIMPLICITY[complexity])
	}
	function some() {
		let result: boolean[]
		do {
			result = [chance(), chance(), chance()]
		} while (!result.some(Boolean))
		return result
	}
	function spawn({ parent, socket, scale, base }: SigilSpawnParams): SigilNode {
		return attach({
			parent,
			socket,
			scale,
			motif: pick({ parent, socket, base }),
		})
	}
	function replay({ poses, ...params }: SigilReplayParams) {
		const saved = state
		return poses.map((pose) => {
			state = saved
			return Object.assign(spawn(params), pose)
		})
	}
	function extend(node: SigilNode) {
		const isRoot = node.socket === "root"
		const isPinned = node.socket === "center"
		const isExt = !isRoot && !isPinned
		const parent = node
		const extension = sigilExtensions.find(
			(motif) => motif.id === node.motif.id,
		)
		if (extension) {
			if (node.motif.id === "spiral" && !isRoot) return
			if (extension.centerScale && grow(node))
				spawn({
					parent,
					socket: "center",
					scale: extension.centerScale,
					base: null,
				})
			if (!isPinned && (isRoot || grow(node)))
				replay({
					parent,
					socket: extension.branchSocket,
					scale: extension.branchScale,
					base: null,
					poses: extension.anchors,
				})
			return
		}
		switch (node.motif.id) {
			case "circle": {
				const [top, pin, bottom] = isRoot
					? some()
					: [
							chance(
								(isPinned ? 0.5 : 1) *
									(1 / (node.level + 1)) ** SIMPLICITY[complexity],
							),
							grow(node),
							chance(
								(isPinned ? 0.5 : 1) *
									(1 / (node.level + 1)) ** SIMPLICITY[complexity],
							) && !isExt,
						]
				if (pin) {
					const motif = pick({ parent, socket: "center", base: null })
					attach({
						parent,
						socket: "center",
						scale: ["circle", "horns"].includes(motif.id) ? 0.5 : 1,
						motif,
					})
				}
				if (top) {
					const motif = pick({ parent, socket: "touch", base: null })
					const child = attach({
						parent,
						socket: "touch",
						scale: ["fire", "horns"].includes(motif.id) ? 1 : 0.5,
						motif,
					})
					if (chance()) child.x = 1
					else
						Object.assign(child, {
							x: Math.SQRT1_2,
							y: Math.SQRT1_2,
							rotation: 45,
						})
				}
				if (bottom)
					Object.assign(
						spawn({ parent, socket: "touch", scale: 0.5, base: null }),
						{ x: -1, rotation: 180 },
					)
				break
			}
			case "arrow":
				if (isRoot)
					spawn({
						parent,
						socket: "stick",
						scale: 0.5,
						base: null,
					}).rotation = 180
				break
			case "cross": {
				if (isPinned) break
				if (isRoot && chance(1 / 3)) {
					replay({
						parent,
						socket: "stick",
						scale: 0.5,
						base: null,
						poses: [0, 90, 180, 270].map((rotation) => ({
							x: Math.cos((rotation * Math.PI) / 180),
							y: Math.sin((rotation * Math.PI) / 180),
							rotation,
							flipY: 1,
						})),
					})
					break
				}
				const [top, sides, bottom] = isRoot
					? some()
					: [grow(node), grow(node), false]
				if (top) spawn({ parent, socket: "stick", scale: 1, base: null }).x = 1
				if (sides) {
					const children = replay({
						parent,
						socket: "stick",
						scale: 1,
						base: null,
						poses: [
							{ x: 0, y: -1, rotation: -90, flipY: 1 },
							{ x: 0, y: 1, rotation: 90, flipY: 1 },
						],
					})
					if (chance()) children[1].flipY = -1
				}
				if (bottom)
					Object.assign(
						spawn({ parent, socket: "stick", scale: 1, base: null }),
						{ x: -1, rotation: 180 },
					)
				break
			}
			case "trident":
				spawn({ parent, socket: "stick", scale: 0.333, base: null }).x = 1.5
				replay({
					parent,
					socket: "stick",
					scale: 0.333,
					base: null,
					poses: [
						{ x: 1, y: 1, rotation: 0, flipY: 1 },
						{ x: 1, y: -1, rotation: 0, flipY: -1 },
					],
				})
				if (isRoot)
					spawn({
						parent,
						socket: "touch",
						scale: 0.5,
						base: null,
					}).rotation = 180
				break
			case "triangle": {
				const [top, pin, bottom] = isRoot
					? some()
					: [grow(node) && !isPinned, grow(node), false]
				if (pin) {
					const motif = pick({ parent, socket: "center", base: null })
					const scale =
						motif.id === "lid"
							? 1
							: motif.id === "triangle"
								? chance()
									? 1
									: 0.5
								: 0.5
					attach({ parent, motif, socket: "center", scale }).rotation = 180
				}
				if (top)
					spawn({ parent, socket: "touch", scale: 0.5, base: null }).x =
						Math.cos((5 / 3) * Math.PI)
				if (bottom)
					Object.assign(
						spawn({ parent, socket: "stick", scale: 0.5, base: null }),
						{ x: -1, rotation: 180 },
					)
				break
			}
			case "pole": {
				let top: boolean, right: boolean, left: boolean, bottom: boolean
				if (isRoot) {
					top = chance()
					right = true
					left = chance()
					bottom = chance()
				} else if (isPinned) {
					top = false
					right = grow(node)
					left = right
					bottom = false
				} else {
					top = grow(node)
					right = grow(node)
					left = right
					bottom = false
				}
				if (top)
					spawn({ parent, socket: "stick", scale: 1 / 3, base: null }).x = 1
				const saved = state
				if (right)
					spawn({
						parent,
						socket: "touch",
						scale: 0.5,
						base: "touch",
					}).rotation = 90
				if (left) {
					state = saved
					const child = spawn({
						parent,
						socket: "touch",
						scale: 0.5,
						base: "touch",
					})
					child.rotation = -90
					if (chance()) child.flipY = -1
				}
				if (bottom)
					Object.assign(
						spawn({ parent, socket: "stick", scale: 1 / 3, base: null }),
						{ x: -1, rotation: 180 },
					)
				break
			}
			case "horns":
				if (grow(node)) {
					const motif = pick({ parent, socket: "center", base: null })
					attach({
						parent,
						motif,
						socket: "center",
						scale: motif.id === "lid" ? 1 : 0.5,
					}).x = 1
				}
				break
			case "crescent":
				if (grow(node))
					spawn({ parent, socket: "center", scale: 1 / 3, base: null })
				break
			case "star":
				if (isRoot && grow(node))
					Object.assign(
						spawn({ parent, socket: "stick", scale: 0.5, base: null }),
						{ x: -1, rotation: 180 },
					)
				break
			case "tail": {
				const tip = isRoot ? chance() : grow(node)
				if (isRoot)
					spawn({
						parent,
						socket: "touch",
						scale: 1,
						base: "touch",
					}).rotation = 180
				if (tip)
					Object.assign(
						spawn({ parent, socket: "stick", scale: 0.25, base: null }),
						{ x: 1.5, y: 2, rotation: -90 },
					)
				break
			}
			case "eagle": {
				const nose = isRoot ? chance() : grow(node)
				const bottom = isRoot ? true : grow(node) && !isExt
				if (nose)
					Object.assign(
						spawn({ parent, socket: "stick", scale: 1 / 3, base: null }),
						{ x: 4 / 3, y: 4 / 3, rotation: -90 },
					)
				if (bottom)
					spawn({
						parent,
						socket: "stick",
						scale: 0.5,
						base: null,
					}).rotation = 180
				break
			}
			case "gem": {
				const [top, pin, bottom] = isRoot ? some() : [false, grow(node), false]
				if (pin) {
					const motif = pick({ parent, socket: "center", base: null })
					attach({
						parent,
						motif,
						socket: "center",
						scale: ["lid", "pole"].includes(motif.id) ? 1 : 0.5,
					})
				}
				if (top)
					spawn({ parent, socket: "stick", scale: 0.5, base: null }).x = 1
				if (bottom)
					Object.assign(
						spawn({ parent, socket: "stick", scale: 0.5, base: null }),
						{ x: -1, rotation: 180 },
					)
				break
			}
			case "sickle":
				if (isRoot ? chance() : grow(node))
					spawn({ parent, socket: "center", scale: 0.5, base: null })
				if (isRoot)
					Object.assign(
						spawn({ parent, socket: "touch", scale: 0.5, base: null }),
						{ x: -1, rotation: 180 },
					)
				break
			case "lightning":
				if (grow(node))
					Object.assign(
						spawn({ parent, socket: "stick", scale: 1, base: null }),
						{ x: 2, y: 2 / 3 },
					)
				if (!isExt)
					spawn({
						parent,
						socket: "stick",
						scale: 1,
						base: null,
					}).rotation = 180
				break
			case "contact": {
				const children = replay({
					parent,
					socket: "stick",
					scale: 1,
					base: null,
					poses: [
						{ x: 0.5, y: 0, rotation: 0, flipY: 1 },
						{ x: -0.5, y: 0, rotation: 180, flipY: 1 },
					],
				})
				if (chance()) children[1].flipY = -1
				break
			}
			case "rotator":
				spawn({ parent, socket: "root", scale: 1, base: null })
				break
		}
	}
	function attach({
		parent,
		motif,
		socket,
		scale,
	}: SigilAttachParams): SigilNode {
		if (++count > MAX_NODES || ++depth > MAX_DEPTH)
			throw new Error("Sigil composition exceeded its work limit")
		const node: SigilNode = {
			motif,
			socket,
			scale,
			level: parent ? parent.level + 1 : 0,
			totalScale: scale * (parent?.totalScale ?? 1),
			offset: offset({ motif, socket, scale }),
			x: 0,
			y: 0,
			rotation: 0,
			flipY: 1,
			children: [],
		}
		if (node.totalScale >= 0.2) extend(node)
		if (socket === "root")
			node.rotation =
				motif.id === "rotator"
					? [180, 90, -90, 45, -45, 135, -135][
							weightedIndex([8, 4, 4, 2, 2, 1, 1])
						]
					: motif.rotation
		parent?.children.push(node)
		depth--
		return node
	}
	if (attachment) return attach(attachment)
	const motif =
		root === "mixed"
			? pick({ parent: null, socket: "root", base: null })
			: sigilMotifs.find((entry) => entry.id === root)
	if (!motif) throw new Error(`Unknown sigil root: ${root}`)
	return attach({ parent: null, motif, socket: "root", scale: 1 })
}

function build(params: SigilSampleParams): SigilNode {
	return construct({ ...params, attachment: null })
}

function decoration({
	seed,
	complexity,
	parent,
	motif,
	socket,
	scale,
}: SigilDecorationParams): SigilNode {
	return construct({
		seed,
		complexity,
		root: "mixed",
		attachment: {
			parent: parent ? { ...parent, children: [] } : null,
			motif,
			socket,
			scale,
		},
	})
}

export const SIGIL_COMPOSITION = { build, decoration, compatible, base, offset }
