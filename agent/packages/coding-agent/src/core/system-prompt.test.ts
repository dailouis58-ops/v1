import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { buildSystemPrompt } from "./system-prompt.js";

const createdDirs: string[] = [];

function createTempProject(): string {
	const dir = mkdtempSync(join(tmpdir(), "pi-system-prompt-"));
	createdDirs.push(dir);
	return dir;
}

afterEach(() => {
	for (const dir of createdDirs.splice(0)) {
		rmSync(dir, { recursive: true, force: true });
	}
});

describe("buildSystemPrompt discovery confidence", () => {
	it("promotes strong content matches into high-confidence targets", () => {
		const projectDir = createTempProject();
		mkdirSync(join(projectDir, "src"), { recursive: true });
		writeFileSync(
			join(projectDir, "src", "refund-summary.ts"),
			"export const refundTotal = refundLabel + refundAmount;\n",
			"utf8",
		);

		const prompt = buildSystemPrompt({
			cwd: projectDir,
			customPrompt: "Update the refundTotal display and refundLabel copy.\nRequirements:\n- preserve the current shape",
		});

		expect(prompt).toContain("HIGH-CONFIDENCE TARGET FILES");
		expect(prompt).toContain("src/refund-summary.ts (strong content match:");
	});

	it("keeps filename-only matches as low-confidence hints", () => {
		const projectDir = createTempProject();
		mkdirSync(join(projectDir, "src"), { recursive: true });
		writeFileSync(join(projectDir, "src", "refund-panel.ts"), "export const panel = true;\n", "utf8");

		const prompt = buildSystemPrompt({
			cwd: projectDir,
			customPrompt: "Update the refund flow copy.\nRequirements:\n- keep it short",
		});

		expect(prompt).toContain("LOW-CONFIDENCE FILE HINTS");
		expect(prompt).toContain("src/refund-panel.ts (weak filename match:");
		expect(prompt).not.toContain("src/refund-panel.ts (strong content match:");
	});

	it("emits a single-surface runtime budget for concentrated tasks", () => {
		const projectDir = createTempProject();
		mkdirSync(join(projectDir, "src"), { recursive: true });
		writeFileSync(
			join(projectDir, "src", "refund-summary.ts"),
			"export const refundTotal = refundLabel + refundAmount;\n",
			"utf8",
		);

		const prompt = buildSystemPrompt({
			cwd: projectDir,
			customPrompt: "Update refundTotal, refundLabel, and refundAmount rendering.\nRequirements:\n- keep the layout\n- keep the formatting\n- keep the labels readable",
		});

		expect(prompt).toContain("EDIT MODE: single-surface");
		expect(prompt).toContain("MINIMUM EDITED FILES: 1");
	});

	it("emits a multi-file runtime budget only when multiple hard targets exist", () => {
		const projectDir = createTempProject();
		mkdirSync(join(projectDir, "src"), { recursive: true });
		writeFileSync(join(projectDir, "src", "refund-summary.ts"), "export const refundTotal = 1;\n", "utf8");
		writeFileSync(join(projectDir, "src", "refund-copy.ts"), "export const refundLabel = 'Refund';\n", "utf8");

		const prompt = buildSystemPrompt({
			cwd: projectDir,
			customPrompt: "Update `src/refund-summary.ts` and `src/refund-copy.ts`.\nRequirements:\n- adjust values\n- adjust labels\n- keep the existing wiring",
		});

		expect(prompt).toContain("EDIT MODE: multi-file");
		expect(prompt).toContain("MINIMUM EDITED FILES: 2");
	});
});
