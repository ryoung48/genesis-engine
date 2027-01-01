import { VEC3 } from "@/model/shared/math/vec3"
import { uiParchment } from "@/ui/components/tokens"
import type {
	Frame,
	FrameParams,
} from "@/ui/genesis/renderer/settlement-sprawl/frame/types"

const { house } = uiParchment.sprawl

function at({ at: middle, pole, stretch }: FrameParams): Frame {
	const east = VEC3.unit(VEC3.cross({ a: pole, b: middle }))
	const north = VEC3.cross({ a: middle, b: east })
	return {
		pointAt: ([across, up]) => {
			const [x, y] = [(across * house) / stretch, up * house]
			return VEC3.unit([
				middle[0] + x * east[0] + y * north[0],
				middle[1] + x * east[1] + y * north[1],
				middle[2] + x * east[2] + y * north[2],
			])
		},
		planeOf: (spot) => [
			(VEC3.dot({ a: spot, b: east }) * stretch) / house,
			VEC3.dot({ a: spot, b: north }) / house,
		],
	}
}

export const FRAME = { at }
