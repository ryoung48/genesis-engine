import { GOVERNMENT_AXES } from "@/model/society/government"

export const GOVERNMENT_FIXTURES = {
	tribalAutocratic: GOVERNMENT_AXES.encode({
		form: "tribal",
		authority: "autocratic",
		succession: "partition",
	}),
	tribalOligarchic: GOVERNMENT_AXES.encode({
		form: "tribal",
		authority: "oligarchic",
		succession: "partition",
	}),
	tribalConfederate: GOVERNMENT_AXES.encode({
		form: "tribal",
		authority: "confederate",
		succession: "elected",
	}),
	monarchySingleHeir: GOVERNMENT_AXES.encode({
		form: "monarchy",
		authority: "oligarchic",
		succession: "single_heir",
	}),
	monarchyElected: GOVERNMENT_AXES.encode({
		form: "monarchy",
		authority: "confederate",
		succession: "elected",
	}),
	republicElected: GOVERNMENT_AXES.encode({
		form: "republic",
		authority: "oligarchic",
		succession: "elected",
	}),
	theocracyAppointment: GOVERNMENT_AXES.encode({
		form: "theocracy",
		authority: "oligarchic",
		succession: "appointment",
	}),
}
