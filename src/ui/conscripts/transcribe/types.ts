export interface SyllableUnit {
	onset: string
	nucleus: string
	coda: string
}

export interface SpellingRule {
	pattern: string
	sounds: string[]
}
