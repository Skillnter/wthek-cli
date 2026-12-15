import * as api from "../src";

describe("entrypoints", () => {
  it("loads the bin without running it when imported", async () => {
    await expect(import("../src/bin")).resolves.toBeDefined();
  });

  it("exposes the public API", () => {
    expect(typeof api.runInit).toBe("function");
    expect(typeof api.runCli).toBe("function");
    expect(api.RULES_FILE).toBe(".cursorrules");
    for (const value of Object.values(api)) {
      expect(value).toBeDefined();
    }
  });
});
