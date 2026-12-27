declare module "troika-three-text" {
	import type { Material, Object3D, Object3DEventMap } from "three"

	export interface TextProps {
		text?: string | null
		font?: string
		fontSize?: number
		fontWeight?: number | string
		color?: string | number
		strokeWidth?: number
		strokeColor?: string | number
		anchorX?: string | number
		anchorY?: string | number
		textRenderingMode?: "distanceField" | "standard"
		renderOrder?: number
		visible?: boolean
		position?: { set(x: number, y: number, z: number): void }
		dispose(): void
		sync(cb?: () => void): void
	}

	export interface TroikaTextRenderInfo {
		/** [minX, minY, maxX, maxY] of the whole text block, in local units. */
		blockBounds: [number, number, number, number]
	}

	export interface TextEventMap extends Object3DEventMap {
		synccomplete: object
	}

	export class Text extends Object3D<TextEventMap> {
		constructor(props?: Partial<TextProps>)
		text: string | null
		font: string
		fontSize: number
		fontWeight: number | string
		color: string | number
		strokeWidth: number
		strokeColor: string | number
		fillOpacity: number
		/** Reads back as two materials when the text has an outline. */
		get material(): Material | Material[]
		set material(value: Material)
		letterSpacing: number
		outlineColor: string | number
		outlineOpacity: number
		outlineWidth: number | string
		outlineBlur: number | string
		anchorX: string | number
		anchorY: string | number
		textRenderingMode: "distanceField" | "standard"
		renderOrder: number
		visible: boolean
		readonly textRenderInfo: TroikaTextRenderInfo | null
		dispose(): void
		sync(cb?: () => void): void
	}
}
