import type { AddRef } from "@/model/starreach/diplomacy/subjects/records/types"
import type { OverlordRef, Subject, SubjectRef } from "@/model/starreach/diplomacy/subjects/types"

const NO_OVERLORD = -1

function of({ state, subject }: SubjectRef): Subject | undefined {
	return state.subjects.find((record) => record.subject === subject)
}

function ofOverlord({ state, overlord }: OverlordRef): Subject[] {
	return state.subjects.filter((record) => record.overlord === overlord)
}

function overlordOf({ state, subject }: SubjectRef): number {
	return of({ state, subject })?.overlord ?? NO_OVERLORD
}

function add({ state, record }: AddRef): void {
	state.subjects.push(record)
}

function remove({ state, subject }: SubjectRef): void {
	state.subjects = state.subjects.filter((record) => record.subject !== subject)
}

export const SUBJECT_RECORDS = { NO_OVERLORD, of, ofOverlord, overlordOf, add, remove }
