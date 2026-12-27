import * as THREE from "three"
import type { SerializedGenesisWorld } from "@/model/worker-protocol/types"
import { COAST_WAVES } from "@/ui/genesis/renderer/coast-waves"
import { CONTOURS } from "@/ui/genesis/renderer/contours"
import { CONTOUR_WORKER } from "@/ui/genesis/renderer/contours/worker"
import { DISEASE_OVERLAY } from "@/ui/genesis/renderer/disease-overlay"
import { LAKE_SHORE_GLSL } from "@/ui/genesis/renderer/lake-shore"
import { createMapProjection } from "@/ui/genesis/renderer/map-projection"
import { PAPER } from "@/ui/genesis/renderer/paper"
import { SURFACE_LIGHTING_GLSL } from "@/ui/genesis/renderer/surface-lighting"
import {
	computeMapGeometryArrays,
	computeTerrainGeometryArrays,
	type MapGeometryArrays,
	type TerrainGeometryArrays,
} from "@/ui/genesis/renderer/terrain-geometry"
import { TRIANGLE_VALUES } from "@/ui/genesis/renderer/triangle-values"
import type { MapCloudMeshInput } from "@/ui/genesis/renderer/types"
import { getColor } from "@/ui/genesis/shared/colors"

interface MeshBuildResult {
	mesh: THREE.Mesh
	faceToRegion: Int32Array
}

function usesSmoothedHeightmapColors(
	colorMode: Parameters<typeof getColor>[1],
): boolean {
	return colorMode === "landHeightmap"
}

export function buildTerrainMesh(
	world: SerializedGenesisWorld,
	colorMode: Parameters<typeof getColor>[1],
	regionColors: Float32Array | null,
	elevationVisible: boolean,
): MeshBuildResult {
	// genesis.worker.ts precomputes this geometry (elevation on) before the
	// world reaches the main thread -- reuse it instead of redoing the
	// normal-averaging pass here, which is what freezes the tab right before
	// the first paint after "Generate". Its colors are stale for any mode,
	// but rebuildTerrain recolors in place right after building. Smoothed
	// heightmap colors differ per vertex, and the in-place recolor ignores the
	// worker's face winding flips, so that mode still computes everything here.
	const precomputed = world.precomputedTerrainGeometry
	const {
		positions,
		normals,
		colors,
		contourSides,
		faceToRegion,
	}: TerrainGeometryArrays =
		precomputed && elevationVisible && !usesSmoothedHeightmapColors(colorMode)
			? precomputed
			: computeTerrainGeometryArrays(
					world,
					colorMode,
					regionColors,
					elevationVisible,
				)

	const geometry = new THREE.BufferGeometry()
	geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3))
	geometry.setAttribute("normal", new THREE.BufferAttribute(normals, 3))
	geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3))
	CONTOUR_WORKER.prepare({
		world,
		geometry,
		sides: contourSides,
		mapOrder: false,
	})
	geometry.setAttribute(
		"occColor",
		new THREE.BufferAttribute(new Float32Array(faceToRegion.length * 9), 3),
	)
	geometry.setAttribute(
		"occMask",
		new THREE.BufferAttribute(new Float32Array(faceToRegion.length * 3), 1),
	)

	// Dithering breaks up 8-bit banding in the smooth Lambertian light falloff
	// across the sphere — without it, the lighting gradient quantizes into
	// visible concentric rings around the terminator.
	const material = new THREE.MeshLambertMaterial({
		vertexColors: true,
		dithering: true,
	})
	const paperStyle = PAPER.uniform(material)
	const waves = COAST_WAVES.uniforms(material)
	material.onBeforeCompile = (shader) => {
		shader.uniforms.uPaperStyle = paperStyle
		shader.uniforms.uWavePixel = waves.pixel
		shader.uniforms.uWaveFrame = waves.frame
		shader.uniforms.uWaveScreen = waves.screen
		shader.uniforms.clearField = waves.towns
		// Normals now come from the geometry's own (properly smoothed)
		// "normal" attribute — no need to fake one from raw position here.
		shader.vertexShader = shader.vertexShader.replace(
			"void main() {",
			`attribute vec3 occColor;
			attribute float occMask;
			varying vec3 vOccColor;
			varying float vOccMask;
			varying vec3 vWorldPos;
			${PAPER.vertexDeclarations}
			${COAST_WAVES.vertexDeclarations}
			${DISEASE_OVERLAY.vertexDeclarations}
			void main() {
				vPaper = paper;
				vShoreDistance = shoreDistance;
				passDisease();
				vOccColor = occColor;
				vOccMask = occMask;
				vWorldPos = position;`,
		)
		shader.fragmentShader = shader.fragmentShader.replace(
			"void main() {",
			`varying vec3 vOccColor;
			varying float vOccMask;
			varying vec3 vWorldPos;
			${PAPER.fragmentDeclarations}
			${COAST_WAVES.fragmentDeclarations}
			${DISEASE_OVERLAY.fragmentDeclarations}
			${LAKE_SHORE_GLSL}
			void main() {`,
		)
		shader.fragmentShader = shader.fragmentShader.replace(
			"#include <color_fragment>",
			`#include <color_fragment>
			vec3 paperPoint = normalize(vWorldPos);
			vec3 occupied = paperTint(vOccColor, paperPoint);
			diffuseColor.rgb = paperSurface(diffuseColor.rgb, paperPoint);
			diffuseColor.rgb = withGlobeCoastWaves(diffuseColor.rgb, paperPoint);
			if (vOccMask > 0.5) {
				float lon = atan(vWorldPos.y, vWorldPos.x);
				float lat = asin(clamp(vWorldPos.z / length(vWorldPos), -1.0, 1.0));
				if (vOccMask > 2.5) {
					diffuseColor.rgb = withLakeShore(diffuseColor.rgb, paperTint(EXPOSED_SHORE, paperPoint), vOccColor);
				} else if (vOccMask > 1.5) {
					vec2 cell = fract(vec2(lon, lat) * 80.0) - 0.5;
					if (dot(cell, cell) < 0.09) {
						diffuseColor.rgb = occupied;
					}
				} else {
					float stripe = fract((lon + lat) * 100.0);
					if (stripe > 0.25 && stripe < 0.75) {
						diffuseColor.rgb = occupied;
					}
				}
			}
			diffuseColor.rgb = withDisease(diffuseColor.rgb, paperPoint);`,
		)
	}

	CONTOURS.attach({
		material,
		visible: false,
		fragmentTarget: "#include <opaque_fragment>",
		colorExpression: "outgoingLight",
	})
	const mesh = new THREE.Mesh(geometry, material)
	mesh.userData.faceSides = contourSides
	return { mesh, faceToRegion }
}

export function buildMapMesh(
	world: SerializedGenesisWorld,
	colorMode: Parameters<typeof getColor>[1],
	regionColors: Float32Array | null,
	centerLongitudeDeg: number,
	projectionLatitudeDeg: number,
): MeshBuildResult {
	// See buildTerrainMesh's comment: genesis.worker.ts precomputes this for
	// the default map center, and rebuildTerrain recolors it in place. Map
	// faces keep their vertex order, so every color mode can reuse it.
	const precomputed = world.precomputedMapGeometry
	const {
		positions,
		colors,
		lonLat,
		contourSides,
		faceToRegion,
	}: MapGeometryArrays =
		precomputed && centerLongitudeDeg === 0 && projectionLatitudeDeg === 0
			? precomputed
			: computeMapGeometryArrays(
					world,
					colorMode,
					regionColors,
					centerLongitudeDeg,
					projectionLatitudeDeg,
				)
	const projection = createMapProjection(
		centerLongitudeDeg,
		projectionLatitudeDeg,
	)

	const geometry = new THREE.BufferGeometry()
	geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3))
	geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3))
	CONTOUR_WORKER.prepare({
		world,
		geometry,
		sides: contourSides,
		mapOrder: true,
	})
	geometry.setAttribute("lonLat", new THREE.BufferAttribute(lonLat, 2))

	const vertexCount = faceToRegion.length * 3
	geometry.setAttribute(
		"occColor",
		new THREE.BufferAttribute(new Float32Array(vertexCount * 3), 3),
	)
	geometry.setAttribute(
		"occMask",
		new THREE.BufferAttribute(new Float32Array(vertexCount), 1),
	)

	const material = new THREE.ShaderMaterial({
		side: THREE.DoubleSide,
		uniforms: {
			uAmbient: { value: new THREE.Vector3(1.0, 1.0, 1.0) },
			uSunDirection: { value: new THREE.Vector3(1.0, 0.0, 0.0) },
			uSunLight: { value: new THREE.Vector3(0.0, 0.0, 0.0) },
		},
		vertexShader: `
			attribute vec3 color;
			attribute vec3 occColor;
			attribute float occMask;
			attribute vec2 lonLat;
			varying vec3 vColor;
			varying vec3 vOccColor;
			varying float vOccMask;
			varying vec2 vWorldPos;
			varying vec2 vLonLat;
			${PAPER.vertexDeclarations}
			${COAST_WAVES.vertexDeclarations}
			${DISEASE_OVERLAY.vertexDeclarations}
			void main() {
				vPaper = paper;
				vShoreDistance = shoreDistance;
				passDisease();
				vColor = color;
				vOccColor = occColor;
				vOccMask = occMask;
				vWorldPos = position.xy;
				vLonLat = lonLat;
				gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
			}
		`,
		fragmentShader: `
			${SURFACE_LIGHTING_GLSL}
			${LAKE_SHORE_GLSL}
			varying vec3 vColor;
			varying vec3 vOccColor;
			varying float vOccMask;
			varying vec2 vWorldPos;
			varying vec2 vLonLat;
			${PAPER.fragmentDeclarations}
			${COAST_WAVES.fragmentDeclarations}
			${DISEASE_OVERLAY.fragmentDeclarations}
			void main() {
				float cosLat = cos(vLonLat.y);
				vec3 surfaceNormal = vec3(
					cosLat * cos(vLonLat.x),
					cosLat * sin(vLonLat.x),
					sin(vLonLat.y)
				);
				vec3 light = surfaceLight(sunlightAt(surfaceNormal));
				vec3 baseColor = paperSurface(vColor, surfaceNormal);
				baseColor = withMapCoastWaves(baseColor, vWorldPos);
				vec3 occupied = paperTint(vOccColor, surfaceNormal);
				vec3 finalColor = baseColor;
				if (vOccMask > 2.5) {
					finalColor = withLakeShore(baseColor, paperTint(EXPOSED_SHORE, surfaceNormal), vOccColor);
				} else if (vOccMask > 1.5) {
					vec2 cell = fract(vWorldPos * 120.0) - 0.5;
					if (dot(cell, cell) < 0.09) {
						finalColor = occupied;
					}
				} else if (vOccMask > 0.5) {
					float stripe = fract((vWorldPos.x + vWorldPos.y) * 150.0);
					if (stripe > 0.25 && stripe < 0.75) {
						finalColor = occupied;
					}
				}
				finalColor = withDisease(finalColor, surfaceNormal) * light;
				gl_FragColor = linearToOutputTexel(vec4(finalColor, 1.0));
			}
		`,
	})
	material.uniforms.uPaperStyle = PAPER.uniform(material)
	const waves = COAST_WAVES.uniforms(material)
	material.uniforms.uWavePixel = waves.pixel
	material.uniforms.uWaveFrame = waves.frame
	material.uniforms.uWaveScreen = waves.screen
	material.uniforms.clearField = waves.towns

	CONTOURS.attach({
		material,
		visible: false,
		fragmentTarget: "gl_FragColor = linearToOutputTexel",
		colorExpression: "finalColor",
	})
	const meshObject = new THREE.Mesh(geometry, material)
	const cloneL = new THREE.Mesh(geometry, material)
	const cloneR = new THREE.Mesh(geometry, material)
	cloneL.position.x = -projection.repeatWidth
	cloneR.position.x = projection.repeatWidth
	meshObject.add(cloneL, cloneR)
	meshObject.userData.faceSides = contourSides
	meshObject.userData.builtCenterLonDeg = centerLongitudeDeg
	return {
		mesh: meshObject,
		faceToRegion,
	}
}

export function buildMapCloudMesh({
	mapMeshGeometry,
	material,
}: MapCloudMeshInput): THREE.Mesh {
	const mesh = new THREE.Mesh(mapMeshGeometry, material)
	mesh.renderOrder = 2
	return mesh
}

// buildMapOccupationOverlay was removed: it duplicated, via a full clone of
// mapMesh's geometry rendered as an always-on separate draw call, exactly
// what mapMesh's own occColor/occMask attributes + fragment shader already
// render in place (see buildMapMesh above and applyFaceRegionColors below).
// That redundant clone was rebuilt on every rebuildTerrain() call --
// including ones triggered by map panning -- making it a real per-pan CPU
// and per-frame GPU cost whenever an occupation overlay was active. Since
// mapMesh already paints the identical stripe for free, nothing else needs
// to build or render this separately.

function applyOccupationOverlayColors(
	geometry: THREE.BufferGeometry,
	faceToRegion: Int32Array,
	occupationOverlay: Float32Array | null,
	faceCount: number,
) {
	const occColorAttribute = geometry.getAttribute("occColor")
	const occMaskAttribute = geometry.getAttribute("occMask")
	if (
		!(occColorAttribute instanceof THREE.BufferAttribute) ||
		!(occMaskAttribute instanceof THREE.BufferAttribute)
	) {
		return
	}

	const occColorArray = occColorAttribute.array as Float32Array
	const occMaskArray = occMaskAttribute.array as Float32Array
	for (let face = 0; face < faceCount; face++) {
		const region = faceToRegion[face]
		const faceBase = face * 9
		const maskBase = face * 3
		if (occupationOverlay) {
			const overlayBase = region * 4
			const alpha = occupationOverlay[overlayBase + 3]
			const mask = alpha > 2.5 ? 3 : alpha > 1.5 ? 2 : alpha > 0.5 ? 1 : 0
			const or = occupationOverlay[overlayBase]
			const og = occupationOverlay[overlayBase + 1]
			const ob = occupationOverlay[overlayBase + 2]
			for (let vertex = 0; vertex < 9; vertex += 3) {
				occColorArray[faceBase + vertex] = or
				occColorArray[faceBase + vertex + 1] = og
				occColorArray[faceBase + vertex + 2] = ob
			}
			occMaskArray[maskBase] = mask
			occMaskArray[maskBase + 1] = mask
			occMaskArray[maskBase + 2] = mask
		} else {
			for (let vertex = 0; vertex < 9; vertex += 3) {
				occColorArray[faceBase + vertex] = 0
				occColorArray[faceBase + vertex + 1] = 0
				occColorArray[faceBase + vertex + 2] = 0
			}
			occMaskArray[maskBase] = 0
			occMaskArray[maskBase + 1] = 0
			occMaskArray[maskBase + 2] = 0
		}
	}
	occColorAttribute.needsUpdate = true
	occMaskAttribute.needsUpdate = true
}

export function applyTerrainColorModeColors(
	meshObject: THREE.Mesh | null,
	world: SerializedGenesisWorld,
	colorMode: Parameters<typeof getColor>[1],
	faceToRegion: Int32Array,
	occupationOverlay: Float32Array | null,
): boolean {
	if (!meshObject) return false
	const geometry = meshObject.geometry
	const colorAttribute = geometry.getAttribute("color")
	if (!(colorAttribute instanceof THREE.BufferAttribute)) return false
	const colorArray = colorAttribute.array
	if (!(colorArray instanceof Float32Array)) return false

	const { mesh, elevation_km } = world
	const { numSides, s_begin_r, s_inner_t, s_outer_t } = mesh
	const triangleElevationKm = TRIANGLE_VALUES.average({
		mesh,
		values: elevation_km,
	})

	const isSmoothHeightmap = usesSmoothedHeightmapColors(colorMode)
	let faceCount = 0
	for (let side = 0; side < numSides; side++) {
		const tOuter = s_outer_t[side]
		if (tOuter < 0) continue
		const region = s_begin_r[side]
		const tInner = s_inner_t[side]
		const vertexElevations = isSmoothHeightmap
			? [
					triangleElevationKm[tInner],
					elevation_km[region],
					triangleElevationKm[tOuter],
				]
			: [elevation_km[region], elevation_km[region], elevation_km[region]]
		const faceBase = faceCount * 9
		for (let vertex = 0; vertex < 3; vertex++) {
			const [r, g, b] = getColor(vertexElevations[vertex], colorMode)
			colorArray[faceBase + vertex * 3] = r
			colorArray[faceBase + vertex * 3 + 1] = g
			colorArray[faceBase + vertex * 3 + 2] = b
		}
		faceCount++
	}
	colorAttribute.needsUpdate = true
	applyOccupationOverlayColors(
		geometry,
		faceToRegion,
		occupationOverlay,
		faceCount,
	)
	return true
}

export function applyMapColorModeColors(
	meshObject: THREE.Mesh | null,
	world: SerializedGenesisWorld,
	colorMode: Parameters<typeof getColor>[1],
	faceToRegion: Int32Array,
	centerLongitudeDeg: number,
	projectionLatitudeDeg: number,
	occupationOverlay: Float32Array | null,
): boolean {
	if (!meshObject) return false
	const geometry = meshObject.geometry
	const colorAttribute = geometry.getAttribute("color")
	if (!(colorAttribute instanceof THREE.BufferAttribute)) return false
	const colorArray = colorAttribute.array
	if (!(colorArray instanceof Float32Array)) return false

	const { mesh, elevation_km } = world
	const { numSides, s_begin_r, s_inner_t, s_outer_t, r_xyz, t_xyz } = mesh
	const projection = createMapProjection(
		centerLongitudeDeg,
		projectionLatitudeDeg,
	)
	const triangleElevationKm = TRIANGLE_VALUES.average({
		mesh,
		values: elevation_km,
	})

	const isSmoothHeightmap = usesSmoothedHeightmapColors(colorMode)
	let faceCount = 0
	for (let side = 0; side < numSides; side++) {
		const tInner = s_inner_t[side]
		const tOuter = s_outer_t[side]
		if (tOuter < 0) continue
		const region = s_begin_r[side]

		const p0 = projection.projectCartesian(
			t_xyz[3 * tInner],
			t_xyz[3 * tInner + 1],
			t_xyz[3 * tInner + 2],
		)
		const p1 = projection.projectCartesian(
			t_xyz[3 * tOuter],
			t_xyz[3 * tOuter + 1],
			t_xyz[3 * tOuter + 2],
		)
		const p2 = projection.projectCartesian(
			r_xyz[3 * region],
			r_xyz[3 * region + 1],
			r_xyz[3 * region + 2],
		)
		const maxLon = Math.max(p0.lon, p1.lon, p2.lon)
		const minLon = Math.min(p0.lon, p1.lon, p2.lon)
		const wraps = maxLon - minLon > Math.PI

		const vertexElevations = isSmoothHeightmap
			? [
					triangleElevationKm[tInner],
					triangleElevationKm[tOuter],
					elevation_km[region],
				]
			: [elevation_km[region], elevation_km[region], elevation_km[region]]
		const triangleInstances = wraps ? 2 : 1
		for (let instance = 0; instance < triangleInstances; instance++) {
			const faceBase = faceCount * 9
			for (let vertex = 0; vertex < 3; vertex++) {
				const [r, g, b] = getColor(vertexElevations[vertex], colorMode)
				colorArray[faceBase + vertex * 3] = r
				colorArray[faceBase + vertex * 3 + 1] = g
				colorArray[faceBase + vertex * 3 + 2] = b
			}
			faceCount++
		}
	}
	colorAttribute.needsUpdate = true
	applyOccupationOverlayColors(
		geometry,
		faceToRegion,
		occupationOverlay,
		faceCount,
	)
	return true
}

export function applyFaceRegionColors(
	meshObject: THREE.Mesh | null,
	faceToRegion: Int32Array,
	regionColors: Float32Array | null,
	occupationOverlay: Float32Array | null,
): boolean {
	if (!meshObject || !regionColors) return false
	const geometry = meshObject.geometry
	const colorAttribute = geometry.getAttribute("color")
	if (!(colorAttribute instanceof THREE.BufferAttribute)) return false
	const colorArray = colorAttribute.array
	if (!(colorArray instanceof Float32Array)) return false

	const faceCount = Math.min(
		faceToRegion.length,
		Math.floor(colorArray.length / 9),
	)
	for (let face = 0; face < faceCount; face++) {
		const region = faceToRegion[face]
		const colorBase = region * 3
		const r = regionColors[colorBase]
		const g = regionColors[colorBase + 1]
		const b = regionColors[colorBase + 2]
		const faceBase = face * 9
		colorArray[faceBase] = r
		colorArray[faceBase + 1] = g
		colorArray[faceBase + 2] = b
		colorArray[faceBase + 3] = r
		colorArray[faceBase + 4] = g
		colorArray[faceBase + 5] = b
		colorArray[faceBase + 6] = r
		colorArray[faceBase + 7] = g
		colorArray[faceBase + 8] = b
	}
	colorAttribute.needsUpdate = true

	applyOccupationOverlayColors(
		geometry,
		faceToRegion,
		occupationOverlay,
		faceCount,
	)
	return true
}
