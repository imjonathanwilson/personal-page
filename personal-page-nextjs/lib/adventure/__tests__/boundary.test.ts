import { describe, expect, it } from "vitest";
import { ESLint } from "eslint";

const eslint = new ESLint({ cwd: process.cwd() });

async function restrictedRuleIds(code: string, filePath: string): Promise<string[]> {
  const [result] = await eslint.lintText(code, { filePath });
  return result.messages
    .filter((message) => message.ruleId?.startsWith("no-restricted-"))
    .map((message) => message.ruleId as string);
}

describe("lib/adventure import boundary", () => {
  it("rejects importing react", async () => {
    const ruleIds = await restrictedRuleIds('import { useState } from "react";\nexport const hook = useState;\n', "lib/adventure/probe.ts");
    expect(ruleIds).toContain("no-restricted-imports");
  });

  it("rejects importing next/link", async () => {
    const ruleIds = await restrictedRuleIds('import Link from "next/link";\nexport const link = Link;\n', "lib/adventure/probe.ts");
    expect(ruleIds).toContain("no-restricted-imports");
  });

  it("rejects node:fs in engine files", async () => {
    const ruleIds = await restrictedRuleIds('import { readFileSync } from "node:fs";\nexport const reader = readFileSync;\n', "lib/adventure/probe.ts");
    expect(ruleIds).toContain("no-restricted-imports");
  });

  it("allows node:fs in cli.ts", async () => {
    const ruleIds = await restrictedRuleIds('import { readFileSync } from "node:fs";\nexport const reader = readFileSync;\n', "lib/adventure/cli.ts");
    expect(ruleIds).not.toContain("no-restricted-imports");
  });

  it("still rejects react in cli.ts", async () => {
    const ruleIds = await restrictedRuleIds('import { useState } from "react";\nexport const hook = useState;\n', "lib/adventure/cli.ts");
    expect(ruleIds).toContain("no-restricted-imports");
  });

  it("rejects browser globals", async () => {
    const windowRuleIds = await restrictedRuleIds("export const width = window.innerWidth;\n", "lib/adventure/probe.ts");
    const storageRuleIds = await restrictedRuleIds('export const saved = localStorage.getItem("save");\n', "lib/adventure/probe.ts");
    expect(windowRuleIds).toContain("no-restricted-globals");
    expect(storageRuleIds).toContain("no-restricted-globals");
  });

  it("accepts a relative import with a .ts extension", async () => {
    const ruleIds = await restrictedRuleIds('import { value } from "./state.ts";\nexport const copy = value;\n', "lib/adventure/probe.ts");
    expect(ruleIds).toEqual([]);
  });
});

describe("lib/adventure determinism boundary", () => {
  it("rejects Math.random in engine files", async () => {
    const ruleIds = await restrictedRuleIds("export const roll = Math.random();\n", "lib/adventure/engine.ts");
    expect(ruleIds).toContain("no-restricted-properties");
  });

  it("rejects argless new Date() in engine files", async () => {
    const ruleIds = await restrictedRuleIds("export const now = new Date();\n", "lib/adventure/engine.ts");
    expect(ruleIds).toContain("no-restricted-syntax");
  });

  it("rejects process.argv in engine files", async () => {
    const ruleIds = await restrictedRuleIds("export const args = process.argv;\n", "lib/adventure/engine.ts");
    expect(ruleIds).toContain("no-restricted-globals");
  });

  it("rejects a bare Date() call in engine files", async () => {
    const ruleIds = await restrictedRuleIds("export const now = Date();\n", "lib/adventure/engine.ts");
    expect(ruleIds).toContain("no-restricted-syntax");
  });

  it("rejects globalThis in engine files", async () => {
    const ruleIds = await restrictedRuleIds("export const host = globalThis.location;\n", "lib/adventure/engine.ts");
    expect(ruleIds).toContain("no-restricted-globals");
  });

  it("allows process.argv in cli.ts", async () => {
    const ruleIds = await restrictedRuleIds("export const args = process.argv;\n", "lib/adventure/cli.ts");
    expect(ruleIds).toEqual([]);
  });
});

describe("lib/adventure test files", () => {
  it("may read fixtures with node:fs", async () => {
    const ruleIds = await restrictedRuleIds('import { readFileSync } from "node:fs";\nexport const reader = readFileSync;\n', "lib/adventure/__tests__/fixture.test.ts");
    expect(ruleIds).toEqual([]);
  });

  it("still may not import react", async () => {
    const ruleIds = await restrictedRuleIds('import { useState } from "react";\nexport const hook = useState;\n', "lib/adventure/__tests__/fixture.test.ts");
    expect(ruleIds).toContain("no-restricted-imports");
  });
});
