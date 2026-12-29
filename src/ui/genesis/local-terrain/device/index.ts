const MOST_WORKERS = { full: 6, light: 2 }

// Phones and tablets draw fewer points and keep fewer workers, for their memory's sake
const light = () => window.matchMedia?.("(pointer: coarse)").matches ?? false

function workers(): number {
	const most = light() ? MOST_WORKERS.light : MOST_WORKERS.full
	return Math.max(1, Math.min(most, (navigator.hardwareConcurrency ?? 2) - 1))
}

export const DEVICE = { light, workers }
