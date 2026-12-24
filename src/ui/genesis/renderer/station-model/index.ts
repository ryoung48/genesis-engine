import * as THREE from "three"
import type { StationKind } from "@/model/celestial/galaxy/stations/types"
import { uiPalette } from "@/ui/components/tokens"
import type {
	RadialPartsInput,
	StationMaterialName,
	StationPart,
	Vector3Tuple,
} from "@/ui/genesis/renderer/station-model/types"
import { STATION_STYLE } from "@/ui/genesis/renderer/station-style"

const QUARTER = Math.PI / 2
const ORIGIN: Vector3Tuple = [0, 0, 0]
// CylinderGeometry stands along Y; stations stand along the orbit's Z axis.
const UPRIGHT: Vector3Tuple = [QUARTER, 0, 0]

const box = (size: Vector3Tuple) => new THREE.BoxGeometry(...size)
const cylinder = (radius: number, length: number) =>
	new THREE.CylinderGeometry(radius, radius, length, 20)
const cone = (radius: number, length: number) =>
	new THREE.ConeGeometry(radius, length, 12)
const ring = (radius: number, tube: number) =>
	new THREE.TorusGeometry(radius, tube, 10, 48)
const sphere = (radius: number) => new THREE.SphereGeometry(radius, 20, 14)
const rock = (radius: number) => new THREE.DodecahedronGeometry(radius, 1)

function radialParts({ count, build }: RadialPartsInput): StationPart[] {
	return Array.from({ length: count }, (_, index) =>
		build((index * 2 * Math.PI) / count),
	).flat()
}

const around = (radius: number, angle: number, z: number): Vector3Tuple => [
	radius * Math.cos(angle),
	radius * Math.sin(angle),
	z,
]

const PARTS: Record<StationKind, () => StationPart[]> = {
	mining: () => [
		{
			geometry: rock(0.6),
			material: "rock",
			position: [-0.25, 0, 0],
			rotation: [0.4, 0.2, 0],
		},
		{
			geometry: box([0.35, 0.5, 0.35]),
			material: "hull",
			position: [0.4, 0, 0.1],
			rotation: ORIGIN,
		},
		{
			geometry: box([0.8, 0.08, 0.08]),
			material: "dark",
			position: [0.55, 0, 0.4],
			rotation: [0, 0.5, 0],
		},
		{
			geometry: cone(0.18, 0.5),
			material: "accent",
			position: [-0.2, 0, 0.72],
			rotation: [-QUARTER, 0, 0],
		},
		{
			geometry: cylinder(0.14, 0.7),
			material: "dark",
			position: [0.75, 0, -0.15],
			rotation: UPRIGHT,
		},
		{
			geometry: box([0.37, 0.52, 0.05]),
			material: "light",
			position: [0.4, 0, 0.12],
			rotation: ORIGIN,
		},
	],
	fuel: () => [
		{
			geometry: cylinder(0.1, 1.8),
			material: "dark",
			position: ORIGIN,
			rotation: UPRIGHT,
		},
		...radialParts({
			count: 4,
			build: (angle) => [
				{
					geometry: sphere(0.32),
					material: "hull",
					position: around(0.48, angle, 0.38),
					rotation: ORIGIN,
				},
				{
					geometry: sphere(0.32),
					material: "hull",
					position: around(0.48, angle, -0.38),
					rotation: ORIGIN,
				},
			],
		}),
		{
			geometry: ring(0.5, 0.05),
			material: "accent",
			position: ORIGIN,
			rotation: ORIGIN,
		},
		{
			geometry: sphere(0.13),
			material: "light",
			position: [0, 0, 0.92],
			rotation: ORIGIN,
		},
	],
	trade: () => [
		{
			geometry: cylinder(0.24, 1.3),
			material: "hull",
			position: ORIGIN,
			rotation: UPRIGHT,
		},
		{
			geometry: ring(0.88, 0.1),
			material: "hull",
			position: ORIGIN,
			rotation: ORIGIN,
		},
		{
			geometry: ring(0.88, 0.05),
			material: "light",
			position: [0, 0, 0.08],
			rotation: ORIGIN,
		},
		{
			geometry: ring(0.5, 0.05),
			material: "accent",
			position: [0, 0, 0.45],
			rotation: ORIGIN,
		},
		...radialParts({
			count: 6,
			build: (angle) => [
				{
					geometry: box([0.7, 0.07, 0.07]),
					material: "dark",
					position: around(0.52, angle, 0),
					rotation: [0, 0, angle],
				},
				{
					geometry: box([0.16, 0.22, 0.26]),
					material: "accent",
					position: around(1.02, angle, 0),
					rotation: [0, 0, angle],
				},
			],
		}),
	],
	military: () => [
		{
			geometry: new THREE.OctahedronGeometry(0.55),
			material: "dark",
			position: ORIGIN,
			rotation: ORIGIN,
		},
		{
			geometry: new THREE.TorusGeometry(0.62, 0.1, 4, 8),
			material: "hull",
			position: ORIGIN,
			rotation: ORIGIN,
		},
		...radialParts({
			count: 4,
			build: (angle) => [
				{
					geometry: box([0.65, 0.09, 0.09]),
					material: "hull",
					position: around(0.78, angle, 0.07),
					rotation: [0, 0, angle],
				},
				{
					geometry: box([0.65, 0.09, 0.09]),
					material: "hull",
					position: around(0.78, angle, -0.07),
					rotation: [0, 0, angle],
				},
				{
					geometry: sphere(0.06),
					material: "light",
					position: around(0.62, angle + QUARTER / 2, 0.12),
					rotation: ORIGIN,
				},
			],
		}),
	],
	science: () => [
		{
			geometry: cylinder(0.17, 0.9),
			material: "hull",
			position: ORIGIN,
			rotation: UPRIGHT,
		},
		{
			geometry: box([1.9, 0.05, 0.05]),
			material: "dark",
			position: ORIGIN,
			rotation: ORIGIN,
		},
		{
			geometry: box([0.62, 0.03, 0.55]),
			material: "panel",
			position: [0.65, 0, 0],
			rotation: ORIGIN,
		},
		{
			geometry: box([0.62, 0.03, 0.55]),
			material: "panel",
			position: [-0.65, 0, 0],
			rotation: ORIGIN,
		},
		{
			geometry: new THREE.SphereGeometry(
				0.42,
				24,
				10,
				0,
				2 * Math.PI,
				0,
				Math.PI / 3,
			),
			material: "accent",
			position: [0, 0, 0.88],
			rotation: [-QUARTER, 0, 0],
		},
		{
			geometry: sphere(0.08),
			material: "light",
			position: [0, 0, -0.5],
			rotation: ORIGIN,
		},
	],
	habitat: () => [
		{
			geometry: cylinder(0.36, 1.7),
			material: "hull",
			position: ORIGIN,
			rotation: UPRIGHT,
		},
		...[-0.55, 0, 0.55].map(
			(z): StationPart => ({
				geometry: ring(0.37, 0.05),
				material: "accent",
				position: [0, 0, z],
				rotation: ORIGIN,
			}),
		),
		...radialParts({
			count: 3,
			build: (angle) => [
				{
					geometry: box([0.03, 0.3, 1.5]),
					material: "light",
					position: around(0.36, angle, 0),
					rotation: [0, 0, angle],
				},
				{
					geometry: box([0.03, 0.42, 1.5]),
					material: "panel",
					position: around(0.72, angle, 0.12),
					rotation: [0, 0, angle],
				},
			],
		}),
		{
			geometry: sphere(0.36),
			material: "hull",
			position: [0, 0, 0.85],
			rotation: ORIGIN,
		},
	],
	independent: () => [
		{
			geometry: box([0.7, 0.4, 0.4]),
			material: "hull",
			position: ORIGIN,
			rotation: [0, 0, 0.2],
		},
		{
			geometry: cylinder(0.2, 0.9),
			material: "accent",
			position: [0.35, 0.3, 0.1],
			rotation: [0.3, 0, 0],
		},
		{
			geometry: box([0.35, 0.35, 0.6]),
			material: "dark",
			position: [-0.35, -0.15, 0.35],
			rotation: [0.2, 0.3, 0],
		},
		{
			geometry: box([0.5, 0.03, 0.4]),
			material: "panel",
			position: [-0.6, 0.35, -0.1],
			rotation: [0.4, 0, 0.5],
		},
		{
			geometry: cylinder(0.12, 0.8),
			material: "hull",
			position: [0.1, -0.35, -0.35],
			rotation: [0, 0, 1],
		},
		{
			geometry: box([0.72, 0.1, 0.1]),
			material: "light",
			position: [0, 0, 0.17],
			rotation: [0, 0, 0.2],
		},
	],
	pirate: () => [
		{
			geometry: rock(0.55),
			material: "rock",
			position: ORIGIN,
			rotation: [0.6, 0.1, 0.3],
		},
		{
			geometry: box([0.4, 0.3, 0.25]),
			material: "dark",
			position: [0.4, 0.1, 0.25],
			rotation: [0.2, 0.3, 0.1],
		},
		...radialParts({
			count: 5,
			build: (angle) => [
				{
					geometry: cone(0.09, 0.55),
					material: "dark",
					position: around(0.72, angle, 0),
					rotation: [0, 0, angle - QUARTER],
				},
				{
					geometry: sphere(0.06),
					material: "accent",
					position: around(0.5, angle + 0.6, 0.28),
					rotation: ORIGIN,
				},
			],
		}),
	],
}

function buildMaterials(
	accent: string,
): Record<StationMaterialName, THREE.Material> {
	const lit = (color: string, glow: number) =>
		new THREE.MeshStandardMaterial({
			color,
			emissive: color,
			emissiveIntensity: glow,
			roughness: 0.7,
			flatShading: true,
			side: THREE.DoubleSide,
		})
	return {
		hull: lit("#cbd5e1", 0.12),
		dark: lit("#64748b", 0.12),
		rock: lit("#7c6a58", 0.08),
		panel: lit("#1e40af", 0.25),
		accent: lit(accent, 0.45),
		light: new THREE.MeshBasicMaterial({ color: "#fde68a" }),
	}
}

function buildStationModel(kind: StationKind): THREE.Group {
	const materials = buildMaterials(
		uiPalette.station[STATION_STYLE.GROUPS[kind]],
	)
	const model = new THREE.Group()
	for (const part of PARTS[kind]()) {
		const mesh = new THREE.Mesh(part.geometry, materials[part.material])
		mesh.position.set(...part.position)
		mesh.rotation.set(...part.rotation)
		model.add(mesh)
	}
	return model
}

export const STATION_MODEL = { build: buildStationModel }
