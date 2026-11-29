export type GovernmentForm =
	| "tribal"
	| "monarchy"
	| "republic"
	| "theocracy"
	| "colonial"

export type GovernmentAuthority =
	| "autocratic"
	| "assembly"
	| "oligarchic"
	| "confederate"

export type GovernmentSuccession =
	| "partition"
	| "single_heir"
	| "elected"
	| "appointment"

export type SuccessionSystem = "single_heir" | "election" | "appointment"

export interface GovernmentAxes {
	form: GovernmentForm
	authority: GovernmentAuthority
	succession: GovernmentSuccession
}

export type GovernmentKey =
	`${GovernmentForm}/${GovernmentAuthority}/${GovernmentSuccession}`
