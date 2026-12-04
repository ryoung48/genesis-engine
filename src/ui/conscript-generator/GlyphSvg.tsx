import type { GlyphSvgProps } from "@/ui/conscript-generator/types"

export function GlyphSvg({ image, label, className }: GlyphSvgProps) {
	return (
		<svg
			viewBox={image.viewBox}
			className={className}
			role="img"
			aria-label={label}
		>
			<path d={image.path} fill="currentColor" />
		</svg>
	)
}
