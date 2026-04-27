import { describe, expect, it } from "vitest";
import {
	extractPromptCandidateFiles,
	filterHardCandidateFiles,
	getBreadthStopThreshold,
	orderUneditedTargets,
	parseMinimumEditedFiles,
	parseRuntimeEditMode,
} from "./agent-loop.js";

describe("getBreadthStopThreshold", () => {
	it("keeps a low threshold when many targets remain", () => {
		expect(getBreadthStopThreshold(8)).toBe(5);
		expect(getBreadthStopThreshold(6)).toBe(5);
	});

	it("relaxes the threshold as the queue shrinks", () => {
		expect(getBreadthStopThreshold(3)).toBe(8);
		expect(getBreadthStopThreshold(1)).toBe(10);
		expect(getBreadthStopThreshold(0)).toBe(10);
	});
});

describe("orderUneditedTargets", () => {
	it("keeps prompt-priority files first and sorts the rest alphabetically", () => {
		const ordered = orderUneditedTargets(
			["src/zeta.ts", "./src/alpha.ts", "src/feature.ts", "src/beta.ts", "src/feature.ts"],
			new Set<string>(["src/alpha.ts"]),
			["src/feature.ts", "src/missing.ts"],
		);

		expect(ordered).toEqual(["src/feature.ts", "src/beta.ts", "src/zeta.ts"]);
	});

	it("normalizes edited paths before filtering", () => {
		const ordered = orderUneditedTargets(
			["./src/a.ts", "src/b.ts", "./src/c.ts"],
			new Set<string>(["./src/b.ts"]),
			["./src/c.ts"],
		);

		expect(ordered).toEqual(["src/c.ts", "src/a.ts"]);
	});
});

describe("extractPromptCandidateFiles", () => {
	const prompt = `FILES EXPLICITLY NAMED IN THE TASK (highest priority — start here):
- src/explicit.ts

HIGH-CONFIDENCE TARGET FILES (coverage pressure applies only here):
- src/strong.ts (strong content match: refundTotal, refundLabel)

EDIT MODE: multi-file
MINIMUM EDITED FILES: 2

LOW-CONFIDENCE FILE HINTS (inspect only if explicit or high-confidence signals do not fully satisfy the task):
- src/weak-name.ts (weak filename match: refund)
- src/weak-content.ts (weak content match: refund)
`;

	it("separates hard and soft prompt candidates", () => {
		expect(extractPromptCandidateFiles(prompt, "hard")).toEqual(["src/explicit.ts", "src/strong.ts"]);
		expect(extractPromptCandidateFiles(prompt, "soft")).toEqual(["src/weak-name.ts", "src/weak-content.ts"]);
	});
});

describe("runtime edit budget parsing", () => {
	const prompt = `EDIT MODE: single-surface
MINIMUM EDITED FILES: 1`;

	it("parses runtime edit mode markers", () => {
		expect(parseRuntimeEditMode(prompt)).toBe("single-surface");
		expect(parseRuntimeEditMode("no marker here")).toBeNull();
	});

	it("parses minimum edited file budget", () => {
		expect(parseMinimumEditedFiles(prompt)).toBe(1);
		expect(parseMinimumEditedFiles("MINIMUM EDITED FILES: 3")).toBe(3);
		expect(parseMinimumEditedFiles("no marker here")).toBe(0);
	});
});

describe("filterHardCandidateFiles", () => {
	it("keeps only hard targets in discovery order", () => {
		const ordered = filterHardCandidateFiles(
			["src/weak-name.ts", "./src/strong.ts", "src/explicit.ts", "src/weak-content.ts"],
			new Set<string>(["src/explicit.ts", "src/strong.ts"]),
		);

		expect(ordered).toEqual(["src/strong.ts", "src/explicit.ts"]);
	});
});
