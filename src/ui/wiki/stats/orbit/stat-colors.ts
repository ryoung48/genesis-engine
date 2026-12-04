export function orbitalPeriodColor(days: number): string {
	const scale = Math.max(
		0,
		Math.min(1, Math.log10(Math.max(days, 0.1) / 0.1) / 6),
	)
	return `hsl(${190 + scale * 80} 55% ${72 - scale * 27}%)`
}

export function massColor(earthMasses: number): string {
	const scale = Math.max(
		0,
		Math.min(1, (Math.log10(Math.max(earthMasses, 0.001)) + 3) / 6),
	)
	return `hsl(${42 - scale * 30} 65% ${78 - scale * 35}%)`
}

export function longitudeColor(degrees: number): string {
	return `hsl(${((degrees % 360) + 360) % 360} 55% 55%)`
}

export function seismologyColor(
	regime: "dead" | "low" | "active" | "extreme",
): string {
	return {
		dead: "#94a3b8",
		low: "#e9c46a",
		active: "#f4a261",
		extreme: "#e0524f",
	}[regime]
}
