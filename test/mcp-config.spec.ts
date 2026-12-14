import {
  detectEditors,
  mcpServerEntry,
  mergeMcpConfig,
  planMcpConfig,
  writeMcpConfig,
} from "../src/core/mcp-config.core";
import { makeProject, read } from "./helpers";

describe("mcp config", () => {
  it("starts the server with npx and no -y", () => {
    expect(mcpServerEntry("cursor")).toEqual({
      args: ["@wthek/mcp"],
      command: "npx",
    });
    expect(mcpServerEntry("vscode")).toEqual({
      args: ["@wthek/mcp"],
      command: "npx",
      type: "stdio",
    });
    expect(Object.keys(mcpServerEntry("claude"))).toEqual(["command", "args"]);
  });

  describe("detectEditors", () => {
    it("finds editors from their markers", () => {
      expect(
        detectEditors(
          makeProject({}, { ".vscode/settings.json": "{}", "CLAUDE.md": "" }),
        ),
      ).toEqual(["claude", "vscode"]);
    });

    it("defaults to Cursor and Claude Code", () => {
      expect(detectEditors(makeProject({}))).toEqual(["claude", "cursor"]);
    });

    it("adds included editors to what it finds", () => {
      expect(
        detectEditors(makeProject({}, { ".vscode/x": "" }), ["cursor"]),
      ).toEqual(["cursor", "vscode"]);
      expect(detectEditors(makeProject({}), ["vscode"])).toEqual([
        "claude",
        "cursor",
        "vscode",
      ]);
    });
  });

  describe("planMcpConfig", () => {
    it("adds to a missing file", () => {
      expect(planMcpConfig(makeProject({}), "claude")).toEqual({
        editor: "claude",
        path: ".mcp.json",
        state: "add",
      });
    });

    it("adds when the servers section is missing or has other servers only", () => {
      const dir = makeProject(
        {},
        {
          ".cursor/mcp.json": "{}",
          ".mcp.json": JSON.stringify({
            mcpServers: { a: { command: "a" }, b: "odd" },
          }),
        },
      );
      expect(planMcpConfig(dir, "cursor").state).toBe("add");
      expect(planMcpConfig(dir, "claude").state).toBe("add");
    });

    it("sees the server by name or by package", () => {
      const dir = makeProject(
        {},
        {
          ".mcp.json": JSON.stringify({ mcpServers: { wthek: {} } }),
          ".vscode/mcp.json": JSON.stringify({
            servers: { x: { args: ["@wthek/mcp"] } },
          }),
        },
      );
      expect(planMcpConfig(dir, "claude").state).toBe("present");
      expect(planMcpConfig(dir, "vscode").state).toBe("present");
    });

    it("leaves files it cannot parse", () => {
      const dir = makeProject(
        {},
        { ".mcp.json": "// nope", ".cursor/mcp.json": "[1]" },
      );
      expect(planMcpConfig(dir, "claude").state).toBe("invalid");
      expect(planMcpConfig(dir, "cursor").state).toBe("invalid");
    });
  });

  describe("mergeMcpConfig", () => {
    it("creates a new config", () => {
      expect(JSON.parse(mergeMcpConfig(undefined, "cursor"))).toEqual({
        mcpServers: { wthek: { args: ["@wthek/mcp"], command: "npx" } },
      });
    });

    it("keeps other servers and settings, and replaces a non-object servers value", () => {
      const merged = JSON.parse(
        mergeMcpConfig(
          JSON.stringify({ inputs: [], servers: { a: { command: "a" } } }),
          "vscode",
        ),
      );
      expect(merged.inputs).toEqual([]);
      expect(Object.keys(merged.servers)).toEqual(["a", "wthek"]);
      expect(
        JSON.parse(mergeMcpConfig('{"mcpServers":[]}', "claude")).mcpServers,
      ).toEqual({
        wthek: { args: ["@wthek/mcp"], command: "npx" },
      });
    });

    it("refuses text that is not a JSON object", () => {
      expect(() => mergeMcpConfig("[]", "claude")).toThrow(
        ".mcp.json is not a JSON object.",
      );
    });
  });

  it("writes the config, creating the folder", () => {
    const dir = makeProject({});
    expect(writeMcpConfig(dir, "cursor")).toBe(".cursor/mcp.json");
    expect(read(dir, ".cursor/mcp.json").endsWith("\n")).toBe(true);
    writeMcpConfig(dir, "cursor");
    expect(
      Object.keys(JSON.parse(read(dir, ".cursor/mcp.json")).mcpServers),
    ).toEqual(["wthek"]);
  });
});
