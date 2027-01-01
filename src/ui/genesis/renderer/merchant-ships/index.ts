import * as THREE from "three"
import { uiParchment } from "@/ui/components/tokens"
import { addMapSlideClones } from "@/ui/genesis/renderer/map-export"
import { MAP_UNITS_PER_RADIAN } from "@/ui/genesis/renderer/map-projection"
import { SHIP_PLACEMENT } from "@/ui/genesis/renderer/merchant-ships/placement"
import { MERCHANT_SHEET } from "@/ui/genesis/renderer/merchant-ships/sheet"
import type {
	CreateShipsParams,
	ShipGeometryParams,
} from "@/ui/genesis/renderer/merchant-ships/types"
import { ERA_GLYPHS } from "@/ui/genesis/renderer/settlement-sprawl/glyphs/eras"
import { TOWN_CLEARINGS } from "@/ui/genesis/renderer/town-clearings"
import { worldPerPixel } from "@/ui/genesis/renderer/world-per-pixel"

const { apartPx } = uiParchment.merchantShips
/** Height of the route on the hull, as a share of the drawing from its foot. */
const WATERLINE = 0.18

const VERTEX = `
attribute vec3 anchor;
attribute vec3 ship;
uniform float shipSize;
uniform float apart;
uniform bool globe;
uniform vec2 tiles;
uniform mat4 clearProjection;
uniform float clearPixel;
${TOWN_CLEARINGS.glsl}
varying vec2 vUv;
varying float vAlpha;
void main() {
	vec4 center = modelViewMatrix * vec4(anchor, 1.0);
	float facing = globe
		? dot(normalize(mat3(modelViewMatrix) * anchor), normalize(-center.xyz))
		: 1.0;
	vAlpha = step(apart, ship.z) * smoothstep(0.05, 0.25, facing);
	vec2 at = vec2(0.5 + position.x * ship.y, 0.5 - position.y);
	vUv = (vec2(mod(ship.x, tiles.x), floor(ship.x / tiles.x)) + at) / tiles;
	vUv.y = 1.0 - vUv.y;
	vec4 middle = clearProjection * (center + vec4(0.0, ${(0.5 - WATERLINE).toFixed(2)} * shipSize, 0.0, 0.0));
	// A ship that would touch a town is left out whole.
	if (townDistance(0.5 + 0.5 * middle.xy / middle.w) * clearPixel < 0.5 * shipSize) vAlpha = 0.0;
	vec4 corner = center + vec4(position.x, position.y + ${(0.5 - WATERLINE).toFixed(2)}, 0.0, 0.0) * shipSize;
	gl_Position = projectionMatrix * corner;
	if (globe) {
		vec4 nearer = projectionMatrix * (corner + vec4(0.0, 0.0, shipSize, 0.0));
		gl_Position.z = nearer.z / nearer.w * gl_Position.w;
	}
	if (vAlpha <= 0.0) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
}`

const FRAGMENT = `
uniform sampler2D sheet;
varying vec2 vUv;
varying float vAlpha;
void main() {
	vec4 color = texture2D(sheet, vUv, -0.5);
	if (color.a < 0.05) discard;
	gl_FragColor = vec4(color.rgb, color.a * vAlpha);
	#include <colorspace_fragment>
}`

function geometryOf({
	ships,
	era,
}: ShipGeometryParams): THREE.InstancedBufferGeometry {
	const geometry = new THREE.InstancedBufferGeometry()
	geometry.setAttribute(
		"position",
		new THREE.Float32BufferAttribute(
			[-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0],
			3,
		),
	)
	geometry.setIndex([0, 1, 2, 0, 2, 3])
	geometry.setAttribute(
		"anchor",
		new THREE.InstancedBufferAttribute(
			Float32Array.from(ships.flatMap(({ at }) => at.toArray())),
			3,
		),
	)
	geometry.setAttribute(
		"ship",
		new THREE.InstancedBufferAttribute(
			Float32Array.from(
				ships.flatMap(({ style, back, apart }) => [
					MERCHANT_SHEET.tileOf({ style, era }),
					back ? -1 : 1,
					apart,
				]),
			),
			3,
		),
	)
	geometry.instanceCount = ships.length
	return geometry
}

/** Merchant ships on the sea routes, each in the style of a port that its route serves. More come into view as it closes in. */
function create({
	renderer,
	clearings,
	techLevel,
	...placing
}: CreateShipsParams): THREE.LOD {
	const globe = placing.view.kind === "globe"
	const units = globe ? 1 : MAP_UNITS_PER_RADIAN
	const material = new THREE.ShaderMaterial({
		vertexShader: VERTEX,
		fragmentShader: FRAGMENT,
		uniforms: {
			...clearings,
			sheet: { value: MERCHANT_SHEET.picture() },
			tiles: {
				value: new THREE.Vector2(MERCHANT_SHEET.columns, MERCHANT_SHEET.rows),
			},
			shipSize: { value: 0 },
			apart: { value: 0 },
			globe: { value: globe },
		},
		transparent: true,
		depthWrite: false,
	})
	const object = new THREE.LOD()
	/** Waits until the view is on show, since the globe and the map are seldom both needed. */
	function launch() {
		const mesh = new THREE.Mesh(
			geometryOf({
				ships: SHIP_PLACEMENT.place(placing),
				era: ERA_GLYPHS.of({ techLevel }),
			}),
			material,
		)
		mesh.frustumCulled = false
		// Over the routes, and under the houses of a port.
		mesh.renderOrder = uiParchment.sprawl.renderOrder - 0.5
		if (!globe) addMapSlideClones(mesh)
		object.add(mesh)
		object.updateWorldMatrix(false, true)
	}
	// The renderer calls this for each camera just before it collects what to draw.
	object.update = (camera) => {
		if (!object.children.length) launch()
		const pixel = worldPerPixel({ renderer, camera }) / units
		material.uniforms.shipSize.value = SHIP_PLACEMENT.widthAt(pixel) * units
		material.uniforms.apart.value = apartPx * pixel
	}
	return object
}

export const MERCHANT_SHIPS = { create }
