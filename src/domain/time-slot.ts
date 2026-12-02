import { createValueObject } from "@sotajs/core";
import { z } from "zod";

export const TimeSlotSchema = z
	.object({
		start: z.date(),
		end: z.date(),
	})
	.refine((slot) => slot.end.getTime() > slot.start.getTime(), {
		message: "Time slot end must be after start",
	});

export type TimeSlotState = z.infer<typeof TimeSlotSchema>;

export const TimeSlot = createValueObject({
	schema: TimeSlotSchema,
	computed: {
		durationMinutes: (state: TimeSlotState) =>
			(state.end.getTime() - state.start.getTime()) / 60_000,
	},
});
