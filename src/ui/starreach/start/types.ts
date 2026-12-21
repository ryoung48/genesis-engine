import type { StartParams } from "@/ui/starreach/types"

export interface PreviewProps extends StartParams {
	compact: boolean
}

export interface DrawParams extends PreviewProps {
	canvas: HTMLCanvasElement
}

export interface StartScreenProps {
	starting: boolean
	error: string | null
	onStart: (params: StartParams) => void
}
