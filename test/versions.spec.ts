import * as fs from "fs";
import * as path from "path";
import { runDetect } from "../src/core/detect.core";
import { planInit, runInit } from "../src/core/init.core";
import {
  findOutdatedPackages,
  isWthekLine,
  majorOf,
  pinPackage,
} from "../src/core/versions.core";
import { createFakeIO, makeProject, optionsFor, read } from "./helpers";

const install = (dir: string, name: string, version: string | object) => {
  const target = path.join(dir, "node_modules", ...name.split("/"));
  fs.mkdirSync(target, { recursive: true });
  fs.writeFileSync(
    path.join(target, "package.json"),
    typeof version === "string"
      ? JSON.stringify({ name, version })
      : JSON.stringify(version),
  );
};

describe("versions", () => {
  it("knows which packages are on the 2.x line", () => {
    expect(isWthekLine("@wthek/express-middleware")).toBe(true);
    expect(isWthekLine("@wthek/error-handling")).toBe(true);
    expect(isWthekLine("http-error-kit")).toBe(true);
    expect(isWthekLine("http-response-status-code")).toBe(true);
    expect(isWthekLine("@wthek/cli")).toBe(false);
    expect(isWthekLine("express")).toBe(false);
    expect(isWthekLine("@wthekx/other")).toBe(false);
  });

  it("pins only the 2.x line", () => {
    expect(pinPackage("http-error-kit")).toBe("http-error-kit@^2.0.0");
    expect(pinPackage("@wthek/zod-transformer")).toBe(
      "@wthek/zod-transformer@^2.0.0",
    );
    expect(pinPackage("zod")).toBe("zod");
  });

  it("reads the highest major a version or range allows", () => {
    expect(majorOf("1.4.1")).toBe(1);
    expect(majorOf("^1.12.0")).toBe(1);
    expect(majorOf("~0.9")).toBe(0);
    expect(majorOf(">=1.0.0 <3")).toBe(1);
    expect(majorOf("^1.2.0 || ^2.0.0")).toBe(2);
    expect(majorOf("v2.0.0")).toBe(2);
    expect(majorOf("latest")).toBeUndefined();
    expect(majorOf("*")).toBeUndefined();
    expect(majorOf("workspace:^1.0.0")).toBeUndefined();
    expect(majorOf("file:../kit-1.0.0.tgz")).toBeUndefined();
    expect(majorOf("github:Skillnter/http-error-kit#v1")).toBeUndefined();
    expect(majorOf("Skillnter/http-error-kit")).toBeUndefined();
  });

  describe("findOutdatedPackages", () => {
    it("prefers the installed version over the range", () => {
      const dir = makeProject({
        dependencies: {
          "http-error-kit": "^2.0.0",
          "@wthek/express-middleware": "^1.0.0",
          express: "^4",
        },
        devDependencies: { "http-response-status-code": "latest" },
      });
      install(dir, "http-error-kit", "1.4.0");
      install(dir, "@wthek/express-middleware", "2.0.0");
      expect(
        findOutdatedPackages(dir, JSON.parse(read(dir, "package.json"))),
      ).toEqual([
        { name: "http-error-kit", source: "installed", version: "1.4.0" },
      ]);
    });

    it("falls back to the range when nothing is installed or the install is unreadable", () => {
      const dir = makeProject({
        dependencies: {
          "@wthek/koa-middleware": "^1.3.0",
          "http-error-kit": "^2.0.0",
        },
        peerDependencies: { "http-response-status-code": "~1.12.0" },
        optionalDependencies: { "@wthek/zod-transformer": "2.0.0" },
      });
      fs.mkdirSync(path.join(dir, "node_modules", "@wthek", "koa-middleware"), {
        recursive: true,
      });
      fs.writeFileSync(
        path.join(
          dir,
          "node_modules",
          "@wthek",
          "koa-middleware",
          "package.json",
        ),
        "{bad",
      );
      install(dir, "http-response-status-code", {
        name: "http-response-status-code",
      });
      expect(
        findOutdatedPackages(dir, JSON.parse(read(dir, "package.json"))),
      ).toEqual([
        {
          name: "@wthek/koa-middleware",
          source: "package.json",
          version: "^1.3.0",
        },
        {
          name: "http-response-status-code",
          source: "package.json",
          version: "~1.12.0",
        },
      ]);
    });

    it("ignores ranges without a version and non-string ranges", () => {
      const dir = makeProject({
        dependencies: {
          "http-error-kit": "latest",
          "@wthek/hono-middleware": 1,
        },
        devDependencies: [],
      });
      expect(
        findOutdatedPackages(dir, JSON.parse(read(dir, "package.json"))),
      ).toEqual([]);
    });
  });
});

describe("init with 1.x packages", () => {
  const OLD = {
    dependencies: {
      express: "^5",
      "@wthek/express-middleware": "^1.2.0",
      "http-error-kit": "^1.4.0",
    },
  };
  const only = { mcp: false, recipe: false, rules: false, skill: false };

  it("plans the upgrade with the missing packages, pinned", async () => {
    const plan = await planInit(optionsFor(makeProject(OLD)), createFakeIO());
    expect(plan.outdated.map((o) => o.name)).toEqual([
      "@wthek/express-middleware",
      "http-error-kit",
    ]);
    expect(plan.installCommand?.args).toEqual([
      "install",
      "@wthek/express-middleware@^2.0.0",
      "http-error-kit@^2.0.0",
    ]);
  });

  it("asks, with no as the default, naming the upgrade", async () => {
    let defaultAnswer: boolean | undefined;
    const io = createFakeIO({
      confirm: async (question, fallback) => {
        io.questions.push(question);
        defaultAnswer = fallback;
        return true;
      },
    });
    const result = await runInit(optionsFor(makeProject(OLD), only), io);
    expect(defaultAnswer).toBe(false);
    expect(io.questions[0]).toBe(
      "Detected Express. Upgrade @wthek/express-middleware and http-error-kit to ^2.0.0?",
    );
    expect(io.logs).toContain(
      "• Upgrade from 1.x to ^2.0.0: @wthek/express-middleware ^1.2.0, http-error-kit ^1.4.0. Code may need changes; see .claude/skills/wthek-error-handling/references/upgrading.md",
    );
    expect(result.applied).toBe(true);
    expect(io.commands[0].args).toContain("http-error-kit@^2.0.0");
  });

  it("names upgrades and installs together", async () => {
    const io = createFakeIO();
    await runInit(
      optionsFor(
        makeProject({
          dependencies: { fastify: "^5", zod: "^4", "http-error-kit": "1.4.0" },
        }),
        only,
      ),
      io,
    );
    expect(io.questions[0]).toBe(
      "Detected Fastify + Zod. Upgrade http-error-kit to ^2.0.0 and install @wthek/fastify-middleware and @wthek/zod-transformer?",
    );
  });

  it("refuses with --yes unless --upgrade is given", async () => {
    const dir = makeProject(OLD);
    await expect(
      runInit(optionsFor(dir, { ...only, yes: true }), createFakeIO()),
    ).rejects.toThrow(
      "Found 1.x packages: @wthek/express-middleware ^1.2.0, http-error-kit ^1.4.0. @wthek/cli sets up the 2.x line only. Re-run with --upgrade",
    );
    const io = createFakeIO();
    const result = await runInit(
      optionsFor(dir, { ...only, upgrade: true, yes: true }),
      io,
    );
    expect(result.applied).toBe(true);
    expect(io.commands).toHaveLength(1);
  });

  it("refuses with --no-install", async () => {
    await expect(
      runInit(
        optionsFor(makeProject(OLD), {
          ...only,
          rules: true,
          install: false,
          yes: true,
        }),
        createFakeIO(),
      ),
    ).rejects.toThrow("--no-install leaves them on 1.x");
  });

  it("explains on a dry run what applying needs", async () => {
    const io = createFakeIO();
    await runInit(optionsFor(makeProject(OLD), { ...only, dryRun: true }), io);
    expect(io.logs).toContain(
      "Applying it needs your confirmation, or --yes --upgrade, because it upgrades 1.x packages.",
    );
    expect(io.commands).toEqual([]);
  });

  it("reports 1.x packages in detect JSON", () => {
    const io = createFakeIO();
    const result = runDetect(optionsFor(makeProject(OLD), { json: true }), io);
    expect(result.outdatedPackages).toHaveLength(2);
    expect(JSON.parse(io.logs[0]).outdatedPackages[0].name).toBe(
      "@wthek/express-middleware",
    );
  });
});
