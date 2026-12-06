import type {
	DrawClassParams,
	WaitParams,
} from "@/model/shared/random/poisson/types"

function wait({ rng, rate }: WaitParams): number {
	return -Math.log(1 - rng()) / rate
}

function drawClass({ classes, rates, total, u }: DrawClassParams): number {
	let acc = 0
	for (const value of classes) {
		acc += rates[value]
		if (u * total < acc) return value
	}
	return classes[classes.length - 1]
}

export const POISSON = { wait, drawClass }
