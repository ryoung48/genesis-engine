export type SigilComplexity = "simple" | "regular" | "complex"
export type SigilSocketKind = "root" | "center" | "touch" | "stick"

export interface SigilMotif {
	id: string
	label: string
	path: string
	weight: number
	rootWeight: number
	rotation: number
	radius: number
	accepts: readonly SigilSocketKind[]
}

export interface SigilExtension extends SigilMotif {
	base: "touch" | "stick"
	placementOffset: number
	centerScale: number
	branchScale: number
	branchSocket: "touch" | "stick"
	anchors: SigilPose[]
}

export interface SigilRadialParams {
	count: number
	radius: number
	phase: number
}

export interface SigilSampleParams {
	seed: string
	complexity: SigilComplexity
	root: string
}

export interface SigilFamilyParams extends SigilSampleParams {
	family: string
}

export interface SigilTreeParams {
	root: SigilNode
	seed: string
}

export interface SigilConstructionParams extends SigilSampleParams {
	attachment: SigilAttachParams | null
}

export interface SigilDecorationParams extends SigilAttachParams {
	seed: string
	complexity: SigilComplexity
}

export interface SigilVariationParams extends SigilTreeParams {
	complexity: SigilComplexity
}

export interface SigilVariantChoice {
	motif: SigilMotif
	scale: number
}

export interface SigilVariantGroup {
	parent: SigilNode
	nodes: SigilNode[]
	choices: SigilVariantChoice[]
}

export type SigilPlacementParams = Pick<
	SigilAttachParams,
	"motif" | "socket" | "scale"
>

export interface SigilNode {
	motif: SigilMotif
	socket: SigilSocketKind
	level: number
	scale: number
	totalScale: number
	offset: number
	x: number
	y: number
	rotation: number
	flipY: number
	children: SigilNode[]
}

export interface SigilPickParams {
	parent: SigilNode | null
	socket: SigilSocketKind
	base: SigilSocketKind | null
}

export interface SigilSpawnParams extends SigilPickParams {
	scale: number
}

export interface SigilAttachParams {
	parent: SigilNode | null
	motif: SigilMotif
	socket: SigilSocketKind
	scale: number
}

export interface SigilPose {
	x: number
	y: number
	rotation: number
	flipY: number
}

export interface SigilReplayParams extends SigilSpawnParams {
	poses: SigilPose[]
}

export type SigilTransform = [number, number, number, number, number, number]

export interface SigilFlattenParams {
	node: SigilNode
	transform: SigilTransform
}

export interface SigilPart {
	motif: string
	path: string
	transform: SigilTransform
	scale: number
	radius: number
}

export interface SigilArcParams {
	x: number
	y: number
	radius: number
	start: number
	end: number
	move: boolean
}

export interface SigilCompatibilityParams {
	motif: SigilMotif
	socket: SigilSocketKind
	parent: string
}

export interface SigilDesign {
	seed: string
	root: string
	parts: SigilPart[]
	viewBox: string
}

export interface SigilSvgParams {
	design: SigilDesign
	strokeWidth: number
}

export interface SigilPathParams {
	part: SigilPart
	strokeWidth: number
}
