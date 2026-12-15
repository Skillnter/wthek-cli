import * as fs from "fs";
import * as path from "path";
import { RULES_BLOCK_START, SKILL_DIR } from "../src/constants";
import { runDetect } from "../src/core/detect.core";
import { planInit, runInit } from "../src/core/init.core";
import { createFakeIO, makeProject, optionsFor, read } from "./helpers";

const FASTIFY_ZOD = {
  dependencies: { fastify: "^5.0.0", zod: "^3.24.0" },
  devDependencies: { typescript: "^5.0.0" },
};

describe("planInit", () => {
  it("plans every step for a detected project", async () => {
    const dir = makeProject(FASTIFY_ZOD, { "pnpm-lock.yaml": "" });
    const plan = await planInit(optionsFor(dir), createFakeIO());
    expect(plan).toMatchObject({
      cwd: dir,
      detected: true,
      framework: "fastify",
      installCommand: {
        args: [
          "add",
          "@wthek/fastify-middleware@^2.0.0",
          "http-error-kit@^2.0.0",
          "@wthek/zod-transformer@^2.0.0",
        ],
        command: "pnpm",
      },
      otherFrameworks: [],
      packageManager: "pnpm",
      recipeFile: {
        exists: false,
        path: ".wthek/error-handling.fastify.zod.ts",
        typescript: true,
      },
      rulesFile: ".cursorrules",
      skillDir: SKILL_DIR,
      validator: "zod",
    });
  });

  it("skips what the options turn off and installs nothing when everything is present", async () => {
    const dir = makeProject({
      dependencies: {
        "@wthek/hono-middleware": "2",
        hono: "4",
        "http-error-kit": "2",
      },
    });
    const plan = await planInit(
      optionsFor(dir, {
        packageManager: "bun",
        recipe: false,
        rules: false,
        skill: false,
      }),
      createFakeIO(),
    );
    expect(plan.packagesToInstall).toEqual([]);
    expect(plan.installCommand).toBeUndefined();
    expect(plan.recipeFile).toBeUndefined();
    expect(plan.rulesFile).toBeUndefined();
    expect(plan.skillDir).toBeUndefined();
    expect(plan.packageManager).toBe("bun");
  });

  it("does not plan an install with --no-install", async () => {
    const plan = await planInit(
      optionsFor(makeProject(FASTIFY_ZOD), { install: false }),
      createFakeIO(),
    );
    expect(plan.packagesToInstall.length).toBe(3);
    expect(plan.installCommand).toBeUndefined();
  });

  it("writes a .ts reference with a JavaScript note in a project without TypeScript", async () => {
    const dir = makeProject({ dependencies: { express: "^5" } });
    const plan = await planInit(optionsFor(dir), createFakeIO());
    expect(plan.recipeFile).toEqual({
      exists: false,
      path: ".wthek/error-handling.express.ts",
      typescript: false,
    });
    await runInit(
      optionsFor(dir, {
        install: false,
        mcp: false,
        rules: false,
        skill: false,
        yes: true,
      }),
      createFakeIO(),
    );
    expect(read(dir, ".wthek/error-handling.express.ts")).toContain(
      "The code is TypeScript: drop the type annotations",
    );
  });

  it("honours --framework and --validator, keeping the other frameworks found", async () => {
    const dir = makeProject({
      dependencies: { express: "^5", "@nestjs/core": "^11", zod: "^3" },
    });
    const plan = await planInit(
      optionsFor(dir, { framework: "EXPRESS", validator: "valibot" }),
      createFakeIO(),
    );
    expect(plan.detected).toBe(false);
    expect(plan.framework).toBe("express");
    expect(plan.validator).toBe("valibot");
    expect(plan.otherFrameworks).toEqual(["nestjs"]);
  });

  it("drops the detected validator with --validator none", async () => {
    const plan = await planInit(
      optionsFor(makeProject(FASTIFY_ZOD), { validator: "None" }),
      createFakeIO(),
    );
    expect(plan.validator).toBeUndefined();
  });

  it("rejects unknown framework and validator names", async () => {
    const dir = makeProject(FASTIFY_ZOD);
    await expect(
      planInit(optionsFor(dir, { framework: "rails" }), createFakeIO()),
    ).rejects.toThrow(/Unknown framework "rails"\. Supported: express, /);
    await expect(
      planInit(optionsFor(dir, { validator: "joi" }), createFakeIO()),
    ).rejects.toThrow(/Unknown validator "joi"\. Supported: .*, or none\./);
  });

  describe("when no framework is detected", () => {
    const empty = () => makeProject({ dependencies: { lodash: "4" } });

    it("asks for one in a terminal", async () => {
      const io = createFakeIO({ answers: ["hono"] });
      const plan = await planInit(optionsFor(empty()), io);
      expect(io.questions[0]).toMatch(
        /Which framework does this project use\?/,
      );
      expect(plan).toMatchObject({ detected: false, framework: "hono" });
    });

    it("stops when the question is aborted", async () => {
      await expect(
        planInit(optionsFor(empty()), createFakeIO({ answers: [undefined] })),
      ).rejects.toThrow("Cancelled. Nothing was changed.");
    });

    it("rejects an unknown answer", async () => {
      await expect(
        planInit(optionsFor(empty()), createFakeIO({ answers: ["rails"] })),
      ).rejects.toThrow(/Unknown framework "rails"/);
    });

    it("asks for --framework outside a terminal or with --yes", async () => {
      await expect(
        planInit(optionsFor(empty()), createFakeIO({ isInteractive: false })),
      ).rejects.toThrow(/Pass --framework <name>/);
      await expect(
        planInit(optionsFor(empty(), { yes: true }), createFakeIO()),
      ).rejects.toThrow(/Pass --framework <name>/);
    });
  });
});

describe("runInit", () => {
  it("asks, installs, writes the setup, copies the skill and adds the rules", async () => {
    const dir = makeProject(FASTIFY_ZOD, { ".cursorrules": "my rule\n" });
    const io = createFakeIO();
    const result = await runInit(optionsFor(dir), io);

    expect(io.questions).toEqual([
      "Detected Fastify + Zod. Install @wthek/fastify-middleware, http-error-kit and @wthek/zod-transformer with a setup file, cursor rules, the agent skill and the MCP server for Cursor?",
    ]);
    expect(io.commands).toEqual([
      {
        args: [
          "install",
          "@wthek/fastify-middleware@^2.0.0",
          "http-error-kit@^2.0.0",
          "@wthek/zod-transformer@^2.0.0",
        ],
        command: "npm",
        cwd: dir,
      },
    ]);
    expect(result.applied).toBe(true);
    expect(result.installed).toHaveLength(3);
    expect(result.filesWritten).toEqual([
      ".wthek/error-handling.fastify.zod.ts",
      `${SKILL_DIR}/`,
      ".cursor/mcp.json",
      ".cursorrules",
    ]);
    expect(JSON.parse(read(dir, ".cursor/mcp.json"))).toEqual({
      mcpServers: { wthek: { args: ["@wthek/mcp"], command: "npx" } },
    });
    expect(read(dir, ".wthek/error-handling.fastify.zod.ts")).toContain(
      "KitFastifyMiddleware",
    );
    expect(fs.existsSync(path.join(dir, SKILL_DIR, "SKILL.md"))).toBe(true);
    const rules = read(dir, ".cursorrules");
    expect(rules.indexOf("my rule\n")).toBe(0);
    expect(rules).toContain(RULES_BLOCK_START);
    expect(rules).toContain(`${SKILL_DIR}/SKILL.md`);
    expect(rules).toContain("Use the `wthek` MCP server");
    expect(io.logs).toContain("Detected Fastify + Zod.");
    expect(io.logs).toContain(
      '  4. Enable the "wthek" MCP server in Cursor when asked. It runs `npx @wthek/mcp`; nothing is added to package.json.',
    );
    expect(io.logs).toContain("Next steps:");
  });

  it("is idempotent: a second run keeps the setup file and replaces the rules block", async () => {
    const dir = makeProject(FASTIFY_ZOD);
    await runInit(
      optionsFor(dir, { install: false, yes: true }),
      createFakeIO(),
    );
    fs.writeFileSync(
      path.join(dir, ".wthek/error-handling.fastify.zod.ts"),
      "edited",
    );

    const io = createFakeIO();
    const result = await runInit(
      optionsFor(dir, { install: false, yes: true, skill: false }),
      io,
    );

    expect(read(dir, ".wthek/error-handling.fastify.zod.ts")).toBe("edited");
    expect(io.logs).toContain(
      "• Keep .wthek/error-handling.fastify.zod.ts (it exists; --force overwrites it)",
    );
    expect(result.filesWritten).toEqual([".cursorrules"]);
    const rules = read(dir, ".cursorrules");
    expect(rules.split(RULES_BLOCK_START)).toHaveLength(2);
    // The skill from the first run is still referenced.
    expect(rules).toContain(`${SKILL_DIR}/SKILL.md`);
  });

  it("overwrites the setup file with --force", async () => {
    const dir = makeProject(FASTIFY_ZOD, {
      ".wthek/error-handling.fastify.zod.ts": "old",
    });
    const result = await runInit(
      optionsFor(dir, {
        force: true,
        install: false,
        mcp: false,
        rules: false,
        skill: false,
        yes: true,
      }),
      createFakeIO(),
    );
    expect(result.filesWritten).toEqual([
      ".wthek/error-handling.fastify.zod.ts",
    ]);
    expect(read(dir, ".wthek/error-handling.fastify.zod.ts")).not.toBe("old");
  });

  it("lists the install step in the next steps when installing was skipped", async () => {
    const io = createFakeIO();
    await runInit(
      optionsFor(makeProject(FASTIFY_ZOD), {
        install: false,
        packageManager: "yarn",
        yes: true,
      }),
      io,
    );
    expect(io.logs).toContain(
      "• Skip install (--no-install). Missing: @wthek/fastify-middleware, http-error-kit, @wthek/zod-transformer",
    );
    expect(io.logs).toContain(
      "  1. Install the missing packages: yarn add @wthek/fastify-middleware@^2.0.0 http-error-kit@^2.0.0 @wthek/zod-transformer@^2.0.0",
    );
  });

  it("asks without an install when everything is installed", async () => {
    const dir = makeProject({
      dependencies: {
        "@wthek/koa-middleware": "2",
        koa: "2",
        "http-error-kit": "2",
      },
    });
    const io = createFakeIO();
    await runInit(optionsFor(dir, { framework: "koa", recipe: false }), io);
    expect(io.questions).toEqual([
      "Using Koa. Add cursor rules, the agent skill and the MCP server for Claude Code and Cursor?",
    ]);
    expect(io.logs).toContain("• All recipe packages are already installed.");
    expect(io.commands).toEqual([]);
  });

  it("words the question for what will actually happen", async () => {
    const dir = makeProject(FASTIFY_ZOD, {
      ".wthek/error-handling.fastify.zod.ts": "old",
    });
    const forced = createFakeIO();
    await runInit(optionsFor(dir, { force: true, skill: false }), forced);
    expect(forced.questions[0]).toBe(
      "Detected Fastify + Zod. Install @wthek/fastify-middleware, http-error-kit and @wthek/zod-transformer with a setup file, cursor rules and the MCP server for Claude Code and Cursor?",
    );
    expect(read(dir, ".cursorrules")).not.toContain("SKILL.md");

    const installOnly = createFakeIO();
    await runInit(
      optionsFor(makeProject(FASTIFY_ZOD), {
        mcp: false,
        recipe: false,
        rules: false,
        skill: false,
      }),
      installOnly,
    );
    expect(installOnly.questions[0]).toBe(
      "Detected Fastify + Zod. Install @wthek/fastify-middleware, http-error-kit and @wthek/zod-transformer?",
    );
  });

  it("mentions other frameworks it found", async () => {
    const io = createFakeIO();
    await runInit(
      optionsFor(
        makeProject({ dependencies: { "@nestjs/core": "11", express: "5" } }),
        {
          dryRun: true,
        },
      ),
      io,
    );
    expect(io.logs).toContain(
      "Also found express. Run with --framework <name> to set up one of those instead.",
    );
  });

  it("changes nothing on a dry run", async () => {
    const dir = makeProject(FASTIFY_ZOD);
    const io = createFakeIO();
    const result = await runInit(optionsFor(dir, { dryRun: true }), io);
    expect(result.applied).toBe(false);
    expect(io.logs).toContain("Dry run: nothing was changed.");
    expect(io.questions).toEqual([]);
    expect(io.commands).toEqual([]);
    expect(fs.readdirSync(dir)).toEqual(["package.json"]);
  });

  it("changes nothing when the user declines", async () => {
    const dir = makeProject(FASTIFY_ZOD);
    const io = createFakeIO({ confirmAnswer: false });
    const result = await runInit(optionsFor(dir), io);
    expect(result.applied).toBe(false);
    expect(io.logs).toContain("Cancelled. Nothing was changed.");
    expect(fs.readdirSync(dir)).toEqual(["package.json"]);
  });

  it("refuses to apply outside a terminal without --yes", async () => {
    await expect(
      runInit(
        optionsFor(makeProject(FASTIFY_ZOD)),
        createFakeIO({ isInteractive: false }),
      ),
    ).rejects.toThrow(/Not an interactive terminal\. Re-run with --yes/);
  });

  it("stops before writing files when the install fails", async () => {
    const dir = makeProject(FASTIFY_ZOD);
    await expect(
      runInit(optionsFor(dir, { yes: true }), createFakeIO({ exitCode: 2 })),
    ).rejects.toThrow(
      "npm install @wthek/fastify-middleware@^2.0.0 http-error-kit@^2.0.0 @wthek/zod-transformer@^2.0.0 failed (exit code 2). Nothing else was changed.",
    );
    expect(fs.readdirSync(dir)).toEqual(["package.json"]);
  });

  it("reports nothing to do when every step is off or done", async () => {
    const dir = makeProject(
      {
        dependencies: {
          "@wthek/hono-middleware": "2",
          hono: "4",
          "http-error-kit": "2",
        },
      },
      { ".wthek/error-handling.hono.ts": "x" },
    );
    const io = createFakeIO();
    const result = await runInit(
      optionsFor(dir, { mcp: false, rules: false, skill: false }),
      io,
    );
    expect(result.applied).toBe(false);
    expect(io.logs).toContain("Nothing to do.");
  });
});

describe("runInit MCP config", () => {
  const only = {
    install: false,
    recipe: false,
    rules: false,
    skill: false,
    yes: true,
  };

  it("configures the editors the project uses, keeping their other servers", async () => {
    const dir = makeProject(FASTIFY_ZOD, {
      ".vscode/mcp.json": JSON.stringify({
        servers: { other: { command: "x" } },
      }),
      "CLAUDE.md": "",
    });
    const result = await runInit(optionsFor(dir, only), createFakeIO());
    expect(result.filesWritten).toEqual([".mcp.json", ".vscode/mcp.json"]);
    expect(JSON.parse(read(dir, ".vscode/mcp.json"))).toEqual({
      servers: {
        other: { command: "x" },
        wthek: { args: ["@wthek/mcp"], command: "npx", type: "stdio" },
      },
    });
  });

  it("uses --editors instead of detection", async () => {
    const dir = makeProject(FASTIFY_ZOD, { "CLAUDE.md": "" });
    const result = await runInit(
      optionsFor(dir, { ...only, editors: ["vscode"] }),
      createFakeIO(),
    );
    expect(result.filesWritten).toEqual([".vscode/mcp.json"]);
  });

  it("keeps configs that already have the server and skips ones it cannot parse", async () => {
    const dir = makeProject(FASTIFY_ZOD, {
      ".cursor/mcp.json": JSON.stringify({
        mcpServers: { errors: { command: "npx", args: ["@wthek/mcp"] } },
      }),
      ".vscode/mcp.json": "{ // comment\n }",
    });
    const io = createFakeIO();
    const result = await runInit(optionsFor(dir, { ...only, rules: true }), io);
    expect(io.logs).toContain(
      "• Keep .cursor/mcp.json (Cursor): it already has the wthek MCP server",
    );
    expect(io.logs).toContain(
      "• Skip .vscode/mcp.json (VS Code): it is not plain JSON, so it is left alone",
    );
    expect(io.logs).toContain(
      '  5. Add the MCP server to .vscode/mcp.json by hand, under "servers": "wthek": {"type":"stdio","command":"npx","args":["@wthek/mcp"]}',
    );
    expect(result.filesWritten).toEqual([".cursorrules"]);
    expect(read(dir, ".vscode/mcp.json")).toBe("{ // comment\n }");
    expect(read(dir, ".cursorrules")).toContain("Use the `wthek` MCP server");
  });

  it("does not mention the MCP server in the rules when no config can be used", async () => {
    const dir = makeProject(FASTIFY_ZOD, { ".cursor/mcp.json": "[]" });
    await runInit(
      optionsFor(dir, { ...only, editors: ["cursor"], rules: true }),
      createFakeIO(),
    );
    expect(read(dir, ".cursorrules")).not.toContain("MCP");
  });

  it("does nothing with --no-mcp", async () => {
    const dir = makeProject(FASTIFY_ZOD);
    const plan = await planInit(
      optionsFor(dir, { mcp: false }),
      createFakeIO(),
    );
    expect(plan.mcpConfigs).toBeUndefined();
    const result = await runInit(
      optionsFor(dir, { ...only, mcp: false, rules: true }),
      createFakeIO(),
    );
    expect(result.filesWritten).toEqual([".cursorrules"]);
    expect(read(dir, ".cursorrules")).not.toContain("MCP");
  });
});

describe("runDetect", () => {
  it("prints a readable report", () => {
    const dir = makeProject(
      {
        dependencies: {
          "@wthek/express-middleware": "1",
          express: "5",
          hono: "4",
          zod: "3",
        },
      },
      { "yarn.lock": "" },
    );
    const io = createFakeIO();
    const result = runDetect(optionsFor(dir), io);
    expect(result.packageManager).toBe("yarn");
    expect(io.logs).toEqual([
      result.summary,
      "Package manager: yarn",
      "Frameworks: hono, express",
      "Validators: zod",
      "Installed @wthek packages: @wthek/express-middleware",
      `Missing: ${result.missingPackages.join(", ")}`,
      "On 1.x: @wthek/express-middleware 1. `npx @wthek/cli init` upgrades them to ^2.0.0.",
      "Run `npx @wthek/cli init` to set it up.",
    ]);
  });

  it("reports an unknown project", () => {
    const io = createFakeIO();
    runDetect(optionsFor(makeProject({}), { packageManager: "npm" }), io);
    expect(io.logs).toEqual([
      "No supported framework detected.",
      "Package manager: npm",
      "Installed @wthek packages: none",
      "Run `npx @wthek/cli init --framework <name>` to choose a framework.",
    ]);
  });

  it("prints JSON with --json", () => {
    const io = createFakeIO();
    const result = runDetect(
      optionsFor(makeProject({ dependencies: { fastify: "5" } }), {
        json: true,
        packageManager: "pnpm",
      }),
      io,
    );
    expect(JSON.parse(io.logs[0])).toEqual(result);
  });
});
