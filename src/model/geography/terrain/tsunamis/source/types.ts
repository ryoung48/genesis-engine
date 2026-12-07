export interface TsunamiSource {
	amplitudeM: number
	radiusKm: number
}

export interface QuakeSourceParams {
	magnitude: number
	edgeKm: number
}

export interface EruptionSourceParams {
	vei: number
	edgeKm: number
}
