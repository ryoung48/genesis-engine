import * as THREE from "three"
import { uiParchment, uiTerrainIcons } from "@/ui/components/tokens"
import { HOUSE_GLYPHS } from "@/ui/genesis/renderer/settlement-sprawl/glyphs"
import type {
	HouseKind,
	WayKind,
} from "@/ui/genesis/renderer/settlement-sprawl/layout/types"
import type {
	Look,
	Mark,
	SprawlMaterialParams,
	SprawlMeshParams,
	WayPart,
} from "@/ui/genesis/renderer/settlement-sprawl/marks/types"
import type { WayCraft } from "@/ui/genesis/renderer/settlement-sprawl/types"
import { PEN } from "@/ui/genesis/renderer/terrain-icon-overlay/pen"

const style = uiParchment.sprawl
const STENCIL_BIT = 2
const { width: WIDTH, height: HEIGHT, teeth: TEETH } = uiParchment.walls
const LOOKS: readonly Look[] = [
	"street",
	"road",
	"planks",
	"band",
	"face",
	"arches",
	"stakes",
	"water",
	"deck",
]
const FLAT = { base: 0, height: 0, teeth: 0, side: 1 } as const
const GROUND_LAYERS: Partial<Record<WayKind, number>> = {
	street: 0,
	road: 0,
	highway: 0,
	lane: 0,
	slope: 1,
	ridge: 1,
	steps: 2,
	quay: 1,
	canalBank: 1.3,
	canal: 1.6,
	footbridge: 2,
	mole: 2,
	pier: 2,
	jetty: 2,
	bridge: 2,
}
const STANDING_LAYER = 3
const TOWERS: ReadonlySet<HouseKind> = new Set(["turret", "spire", "gate"])
const EMBANKMENT: readonly WayPart[] = [
	{ ...FLAT, look: "band", width: 0.17, base: 0.08 },
	{ ...FLAT, look: "face", width: 0.17, height: 0.08 },
]
/** Each way as the flat pieces that show its top and its near side, from the back forward. */
const PARTS: Record<WayKind, readonly WayPart[]> = {
	street: [{ ...FLAT, look: "street", width: 0.46 }],
	road: [{ ...FLAT, look: "road", width: 0.3, side: -1 }],
	highway: [{ ...FLAT, look: "road", width: 0.3 }],
	lane: [{ ...FLAT, look: "street", width: 0.27 }],
	steps: [{ ...FLAT, look: "planks", width: 0.34 }],
	slope: [{ ...FLAT, look: "band", width: 0.045 }],
	ridge: [{ ...FLAT, look: "band", width: 0.072 }],
	canalBank: [{ ...FLAT, look: "band", width: 0.42 }],
	canal: [{ ...FLAT, look: "water", width: 0.32 }],
	footbridge: [
		{ ...FLAT, look: "deck", width: 0.34, base: 0.12 },
		{ ...FLAT, look: "arches", width: 0.34, base: -0.06, height: 0.18 },
	],
	pier: [{ ...FLAT, look: "planks", width: 0.24 }],
	jetty: [{ ...FLAT, look: "planks", width: 0.12 }],
	quay: EMBANKMENT,
	mole: EMBANKMENT,
	bridge: [
		{ ...FLAT, look: "deck", width: 0.4, base: 0.16 },
		{ ...FLAT, look: "arches", width: 0.4, base: -0.08, height: 0.24 },
	],
	yardWall: [
		{ ...FLAT, look: "band", width: 0.08, base: 0.15 },
		{ ...FLAT, look: "face", width: 0.08, height: 0.15 },
	],
	wall: [
		{ ...FLAT, look: "band", width: WIDTH, base: HEIGHT },
		{ ...FLAT, look: "face", width: WIDTH, height: HEIGHT, teeth: TEETH },
	],
	farWall: [
		{
			...FLAT,
			look: "face",
			width: WIDTH,
			base: HEIGHT,
			teeth: TEETH,
			side: -1,
		},
		{ ...FLAT, look: "band", width: WIDTH, base: HEIGHT },
		{ ...FLAT, look: "face", width: WIDTH, height: HEIGHT },
	],
	greatWall: [
		{ ...FLAT, look: "band", width: 0.34, base: 0.55 },
		{ ...FLAT, look: "face", width: 0.34, height: 0.55, teeth: 0.16 },
	],
	// Negative battlements leave the top of the face ragged.
	brokenWall: [{ ...FLAT, look: "face", width: 0.34, height: 0.5, teeth: -1 }],
	// Negative battlements leave the top of the face ragged.
	slightedWall: [
		{ ...FLAT, look: "face", width: WIDTH, height: HEIGHT, teeth: -1 },
	],
	risingWall: [
		{ ...FLAT, look: "band", width: 0.34, base: 0.26 },
		{ ...FLAT, look: "face", width: 0.34, height: 0.26 },
	],
}
/** Ways made in another manner than those of gabled towns. */
const CRAFTS: Record<Exclude<WayCraft, "usual">, readonly WayPart[]> = {
	// Logs stand the same whichever side is seen.
	logs: [{ ...FLAT, look: "stakes", width: 0, height: HEIGHT, teeth: TEETH }],
	// What is left of a wall of logs: short and uneven stumps.
	stumps: [
		{ ...FLAT, look: "stakes", width: 0, height: 0.4 * HEIGHT, teeth: TEETH },
	],
	stone: [
		{ ...FLAT, look: "band", width: 0.3, base: 0.12 },
		{ ...FLAT, look: "face", width: 0.3, height: 0.12 },
	],
	posts: [
		{ ...FLAT, look: "planks", width: 0.2, base: 0.14 },
		{ ...FLAT, look: "arches", width: 0.2, base: -0.06, height: 0.2 },
	],
}

const VERTEX = `
attribute vec3 from;
attribute vec3 to;
attribute vec4 form;
attribute vec3 trim;
uniform float houseSize;
uniform float housePx;
uniform float appearPx;
uniform float outskirtsPx;
uniform vec2 tiles;
uniform bool globe;
varying vec2 vUv;
varying vec2 vAt;
varying vec2 vSpan;
varying float vTeeth;
varying float vSide;
varying float vLook;
varying float vAlpha;
varying float vPx;
void main() {
	float look = form.x;
	float width = form.y;
	float appear = mix(appearPx, outskirtsPx, trim.z);
	vec4 a = modelViewMatrix * vec4(from, 1.0);
	vec4 b = modelViewMatrix * vec4(to, 1.0);
	float facing = globe
		? dot(normalize(mat3(modelViewMatrix) * from), normalize(-a.xyz))
		: 1.0;
	vAlpha = smoothstep(appear, appear * 1.35, housePx) * smoothstep(0.05, 0.25, facing);
	vLook = look;
	vTeeth = trim.x;
	vSide = trim.y;
	vec2 at = position.xy + 0.5;
	vec4 corner = a;
	vec2 run = b.xy - a.xy;
	vPx = width * 1.15 * housePx;
	if (look >= 0.0) {
		// A barge that sails to the left is the same drawing mirrored.
		float across = trim.y < 0.0 ? 1.0 - at.x : at.x;
		vUv = vec2(mod(look, tiles.x) + across, tiles.y - 1.0 - floor(look / tiles.x) + at.y) / tiles;
		corner.xy += vec2(position.x, at.y - ${(1 - HOUSE_GLYPHS.foot).toFixed(2)}) * width * houseSize * 1.15;
	} else {
		float span = length(run) / houseSize;
		vec2 along = span > 0.0 ? normalize(run) : vec2(1.0, 0.0);
		vec2 left = vec2(-along.y, along.x);
		corner = mix(a, b, at.x);
		if (look > -4.5 || look < -7.5) {
			float cap = look < -3.5 ? 0.5 * width : 0.0;
			corner.xy += houseSize * (along * position.x * 2.0 * cap + left * position.y * width + vec2(0.0, form.z));
			vAt = vec2(at.x * span, position.y * width);
			vSpan = vec2(span, width);
		} else {
			vec2 near = left.y > 0.0 ? -left : left;
			float tall = form.w + max(trim.x, 0.0);
			corner.xy += houseSize * (near * trim.y * 0.5 * width + vec2(0.0, form.z + at.y * tall));
			vAt = vec2(at.x * span, at.y * tall);
			vSpan = vec2(span, form.w);
		}
	}
	gl_Position = projectionMatrix * corner;
	if (globe) {
		vec4 nearer = projectionMatrix * (corner + vec4(0.0, 0.0, houseSize * 2.0, 0.0));
		gl_Position.z = nearer.z / nearer.w * gl_Position.w;
	}
	if (vAlpha <= 0.0 || (!globe && abs(run.x) > 2.0)) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
}`

const FRAGMENT = `
uniform sampler2D atlas;
uniform vec2 tiles;
uniform float linePx;
uniform float silhouette;
uniform vec3 ink;
uniform vec3 deck;
uniform vec3 road;
uniform vec3 highway;
uniform vec3 water;
uniform float housePx;
varying vec2 vUv;
varying vec2 vAt;
varying vec2 vSpan;
varying float vTeeth;
varying float vSide;
varying float vLook;
varying float vAlpha;
varying float vPx;

const float TOOTH = 0.27;
const float DASH = 0.95;
const float STAKE = 0.19;
const float FACE_TONE = 0.16;
const float STREET_TONE = 0.1;
// Enough to keep what stands behind from being drawn, without showing.
const float TAKEN = 0.001;
// Line of a drawing as it was drawn, and the most it is thickened by, against its width.
const float DRAWN_LINE = 0.057;
const float MOST_ADDED = 0.06;

float line(float away, float width) {
	float soft = 0.6 / housePx;
	return 1.0 - smoothstep(width - soft, width + soft, away);
}

// What hides the things behind it and lets the ground show through.
vec4 open_(float marks) {
	return vec4(ink, max(marks, TAKEN));
}

float inked(vec2 uv) {
	float a = texture2D(atlas, uv).a;
	return clamp((a - silhouette) / (1.0 - silhouette), 0.0, 1.0);
}

// A drawing small on the screen has its lines spread, to weigh as much as those of the trees.
vec4 drawing() {
	float alpha = texture2D(atlas, vUv).a;
	float most = inked(vUv);
	float added = clamp(linePx - DRAWN_LINE * vPx, 0.0, MOST_ADDED * vPx);
	vec2 reach = 0.5 * added / vPx / tiles;
	for (int i = 0; i < 8; i++) {
		float turn = 0.7854 * float(i);
		most = max(most, inked(vUv + reach * vec2(cos(turn), sin(turn))));
	}
	return vec4(ink, most > 0.0 || alpha >= 0.5 * silhouette ? max(most, TAKEN) : 0.0);
}

float chance(vec2 cell) {
	return fract(sin(dot(cell, vec2(12.9898, 78.233))) * 43758.5453);
}

vec4 upright(float pen) {
	float x = vAt.x;
	float y = vAt.y;
	float tall = vSpan.y;
	float marks = y < pen ? 1.0 : 0.0;
	if (vTeeth < 0.0) {
		vec2 stump = vec2(floor(x / 0.24), floor(vSpan.x * 97.0));
		float top = tall * (chance(stump) < 0.2 ? 0.12 : 0.3 + 0.7 * chance(stump.yx));
		if (y > top) discard;
		marks = max(marks, max(line(top - y, pen), line(abs(fract(x / 0.24) - 0.5) * 0.24, pen * 0.3)));
	} else if (vTeeth > 0.0 && y > tall) {
		float at = fract(x / TOOTH) * TOOTH;
		float wide = TOOTH * 0.58;
		if (at > wide) {
			if (y > tall + pen) discard;
			marks = 1.0;
		} else {
			marks = max(marks, max(line(min(at, wide - at), pen * 0.7), line(tall + vTeeth - y, pen)));
		}
	} else if (vTeeth == 0.0) {
		marks = max(marks, line(tall - y, pen * 0.6));
	}
	// A few stones, where there is room to see them.
	float course = floor(y / 0.12);
	float stone = x / 0.3 + 0.5 * mod(course, 2.0);
	float laid = step(0.62, chance(vec2(floor(stone), course))) * step(abs(fract(stone) - 0.5), 0.36)
		* line(abs(fract(y / 0.12) - 0.5) * 0.12, 0.016) * step(y, tall - 0.04);
	marks = max(marks, 0.7 * laid * smoothstep(18.0, 26.0, housePx) * step(0.2, tall));
	return open_(max(marks, FACE_TONE));
}

vec4 stakes(float pen) {
	float at = abs(fract(vAt.x / STAKE) - 0.5) * 2.0;
	float tip = vSpan.y + max(vTeeth, 0.0) * (1.0 - at);
	if (vAt.y > tip + pen * 0.5) discard;
	float marks = max(line(tip - vAt.y, pen), 0.8 * line((1.0 - at) * 0.5 * STAKE, pen * 0.4));
	if (vAt.y < pen) marks = 1.0;
	return open_(max(marks, FACE_TONE));
}

vec4 arches(float pen) {
	float bays = max(1.0, floor(vSpan.x / 0.42 + 0.5));
	float bay = vSpan.x / bays;
	vec2 at = vec2((fract(vAt.x / bay) - 0.5) * bay, vAt.y);
	float opening = length(vec2(at.x / (0.34 * bay), at.y / (0.62 * vSpan.y)));
	if (opening < 0.8) discard;
	float marks = max(1.0 - step(1.1, opening), line(vSpan.y - vAt.y, pen * 0.8));
	return open_(max(marks, FACE_TONE));
}

vec4 level(float pen) {
	float rim = line(0.5 * vSpan.y - abs(vAt.y), pen * 0.8);
	if (vLook > -1.5) return vec4(ink, STREET_TONE * line(abs(vAt.y), 0.4 * vSpan.y));
	if (vLook > -2.5) {
		// The distance already come along the road travels in the slot for battlements.
		float at = fract((vAt.x + vTeeth) / DASH) * DASH;
		bool busy = vSide > 0.0;
		float half_ = max(busy ? 0.06 : 0.042, 0.55 / housePx);
		vec2 off = vec2(max(0.0, abs(at - 0.5 * DASH) - (busy ? 0.34 : 0.25)), vAt.y);
		return vec4(busy ? highway : road, 0.9 * line(length(off), half_));
	}
	if (vLook > -3.5) {
		float board = line(abs(fract(vAt.x / 0.17) - 0.5) * 0.17, 0.016);
		return open_(max(rim, 0.8 * board));
	}
	return open_(rim);
}

void main() {
	vec4 color;
	float pen = clamp(linePx / housePx, 0.05, 0.09);
	if (vLook < -8.5) {
		// The floor of a bridge hides the river under it.
		float rim = line(0.5 * vSpan.y - abs(vAt.y), 0.8 * pen);
		color = vec4(mix(deck, ink, rim), 1.0);
	} else if (vLook < -7.5) {
		color = vec4(water, 1.0);
	} else if (vLook >= 0.0) {
		color = drawing();
	} else {
		color = vLook > -4.5 ? level(pen) : vLook > -5.5 ? upright(pen) : vLook > -6.5 ? arches(pen) : stakes(pen);
	}
	if (color.a <= 0.0) discard;
	gl_FragColor = vec4(color.rgb, color.a * vAlpha);
	#include <colorspace_fragment>
}`

function marksOf({ sprawl }: SprawlMeshParams): Mark[] {
	const marks: Mark[] = [
		...sprawl.houses.map((house) => ({ house, side: 1 })),
		...sprawl.barges.map((house) => ({ house, side: house.heading })),
	].map(({ house, side }) => ({
		from: house.position,
		to: house.position,
		look: HOUSE_GLYPHS.tileOf(house),
		width: house.size,
		base: 0,
		height: 0,
		teeth: 0,
		side,
		outlying: house.outlying,
		layer: STANDING_LAYER,
		nearer: TOWERS.has(house.kind) ? 0.3 : 0,
	}))
	for (const { kind, from, to, outlying, start, craft } of sprawl.ways)
		for (const { look, ...part } of craft === "usual"
			? PARTS[kind]
			: CRAFTS[craft])
			marks.push({
				...part,
				teeth: look === "road" ? start : part.teeth,
				from,
				to,
				look: -1 - LOOKS.indexOf(look),
				outlying,
				layer: GROUND_LAYERS[kind] ?? STANDING_LAYER,
				nearer: 0,
			})
	return marks
}

function geometryOf(params: SprawlMeshParams): THREE.InstancedBufferGeometry {
	const up = params.view.kind === "globe" ? 2 : 1
	const height = ({ from, to, nearer }: Mark) =>
		(from[up] + to[up]) / 2 - nearer * params.houseSize
	// Nearest first: each mark stencils out what stands behind it.
	const marks = marksOf(params)
		.sort((a, b) => a.layer - b.layer || height(b) - height(a))
		.reverse()
	const from = new Float32Array(3 * marks.length)
	const to = new Float32Array(3 * marks.length)
	const form = new Float32Array(4 * marks.length)
	const trim = new Float32Array(3 * marks.length)
	marks.forEach((mark, i) => {
		from.set(mark.from, 3 * i)
		to.set(mark.to, 3 * i)
		form.set([mark.look, mark.width, mark.base, mark.height], 4 * i)
		trim.set([mark.teeth, mark.side, mark.outlying ? 1 : 0], 3 * i)
	})
	const geometry = new THREE.InstancedBufferGeometry()
	geometry.setAttribute(
		"position",
		new THREE.Float32BufferAttribute(
			[-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0],
			3,
		),
	)
	geometry.setIndex([0, 1, 2, 0, 2, 3])
	geometry.instanceCount = marks.length
	geometry.setAttribute("from", new THREE.InstancedBufferAttribute(from, 3))
	geometry.setAttribute("to", new THREE.InstancedBufferAttribute(to, 3))
	geometry.setAttribute("form", new THREE.InstancedBufferAttribute(form, 4))
	geometry.setAttribute("trim", new THREE.InstancedBufferAttribute(trim, 3))
	return geometry
}

/** One material draws all the tiles of a view. */
function material({
	view,
	houseSize,
}: SprawlMaterialParams): THREE.ShaderMaterial {
	return new THREE.ShaderMaterial({
		vertexShader: VERTEX,
		fragmentShader: FRAGMENT,
		uniforms: {
			atlas: { value: HOUSE_GLYPHS.atlas().texture },
			tiles: {
				value: new THREE.Vector2(HOUSE_GLYPHS.columns, HOUSE_GLYPHS.rows),
			},
			ink: { value: new THREE.Color(style.ink) },
			silhouette: { value: PEN.silhouetteAlpha },
			linePx: {
				value: 0.85 * uiTerrainIcons.plant.widthPx * uiTerrainIcons.maxGrowth,
			},
			deck: { value: new THREE.Color(style.deck) },
			road: { value: new THREE.Color(uiParchment.track) },
			highway: { value: new THREE.Color(uiParchment.road) },
			water: { value: new THREE.Color(uiParchment.river) },
			houseSize: { value: houseSize },
			housePx: { value: 0 },
			appearPx: { value: style.appearPx },
			outskirtsPx: { value: style.outskirtsPx },
			globe: { value: view.kind === "globe" },
		},
		transparent: true,
		depthWrite: false,
		side: THREE.DoubleSide,
		// A bit of the stencil apart from the one the terrain icons mark.
		stencilWrite: true,
		stencilRef: STENCIL_BIT,
		stencilFuncMask: STENCIL_BIT,
		stencilWriteMask: STENCIL_BIT,
		stencilFunc: THREE.NotEqualStencilFunc,
		stencilZPass: THREE.ReplaceStencilOp,
	})
}

/** Draws every house and wall of a tile in one go, as flat pieces that face the viewer. */
function mesh(
	params: SprawlMeshParams,
): THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial> {
	const result = new THREE.Mesh(geometryOf(params), params.material)
	result.frustumCulled = false
	result.renderOrder = style.renderOrder
	return result
}

export const SPRAWL_MARKS = { material, mesh }
