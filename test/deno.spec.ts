import * as fs from "fs";
import * as os from "os";
import * as path from "path";
import {
  findDenoConfig,
  parseDenoSpecifier,
  readDenoDependencies,
  stripJsonc,
} from "../src/core/deno.core";
import { runDetect } from "../src/core/detect.core";
import { planInit, runInit } from "../src/core/init.core";
import {
  detectPackageManager,
  readProjectManifest,
  usesTypeScript,
} from "../src/core/project.core";
import { createFakeIO, makeProject, optionsFor, read } from "./helpers";

/** A project with only the given files (no package.json). */
const makeDir = (files: Record<string, string>): string => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "wthek-cli-deno-"));
  for (const [file, content] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(dir, file)), { recursive: true });
    fs.writeFileSync(path.join(dir, file), content);
  }
  return dir;
};

const OAK = JSON.stringify({
  imports: {
    "@oak/oak": "jsr:@oak/oak@^17.1.0",
    zod: "npm:zod@^4.1.0",
    "@std/assert": "jsr:@std/assert@^1",
  },
});

describe("stripJsonc", () => {
  it("removes comments and trailing commas, keeping strings intact", () => {
    const text = [
      "{",
      "  // a comment",
      '  "a": "x, } // not a comment", /* block */',
      '  "b": "say \\"hi\\" /* still text */",',
      '  "c": [1, 2, /* last */ ],',
      "}",
    ].join("\n");
    expect(JSON.parse(stripJsonc(text))).toEqual({
      a: "x, } // not a comment",
      b: 'say "hi" /* still text */',
      c: [1, 2],
    });
  });

  it("copes with comments that run to the end of the text", () => {
    expect(stripJsonc('{"a": 1} // end')).toBe('{"a": 1} ');
    expect(stripJsonc('{"a": 1} /* open')).toBe('{"a": 1} ');
  });

  it("keeps commas between values", () => {
    expect(JSON.parse(stripJsonc('{"a": [1 , 2], "b": 3}'))).toEqual({
      a: [1, 2],
      b: 3,
    });
  });
});

describe("parseDenoSpecifier", () => {
  it("reads npm and jsr specifiers", () => {
    expect(parseDenoSpecifier("npm:zod@^4.1.0")).toEqual(["zod", "^4.1.0"]);
    expect(parseDenoSpecifier("jsr:@oak/oak@^17")).toEqual(["@oak/oak", "^17"]);
    expect(
      parseDenoSpecifier("npm:@wthek/oak-middleware@2.0.0/sub/path"),
    ).toEqual(["@wthek/oak-middleware", "2.0.0"]);
    expect(parseDenoSpecifier("npm:zod")).toEqual(["zod", "*"]);
    expect(parseDenoSpecifier("npm:zod/mini")).toEqual(["zod", "*"]);
  });

  it("ignores URLs, paths and malformed specifiers", () => {
    expect(
      parseDenoSpecifier("https://deno.land/x/oak@v12.6.1/mod.ts"),
    ).toBeUndefined();
    expect(parseDenoSpecifier("./src/")).toBeUndefined();
    expect(parseDenoSpecifier("npm:/zod@^4/")).toBeUndefined();
  });
});

describe("readDenoDependencies", () => {
  it("is undefined without a Deno config", () => {
    expect(readDenoDependencies(makeDir({}))).toBeUndefined();
    expect(findDenoConfig(makeDir({}))).toBeUndefined();
  });

  it("reads the imports of deno.json", () => {
    expect(readDenoDependencies(makeDir({ "deno.json": OAK }))).toEqual({
      "@oak/oak": "^17.1.0",
      "@std/assert": "^1",
      zod: "^4.1.0",
    });
  });

  it("reads deno.jsonc with comments, and the import map it names", () => {
    const dir = makeDir({
      "deno.jsonc":
        '{\n  // config\n  "importMap": "./maps/import_map.json",\n  "imports": { "zod": "npm:zod@^4", "x": 1, },\n}',
      "maps/import_map.json": JSON.stringify({
        imports: { "@oak/oak": "jsr:@oak/oak@^17" },
      }),
    });
    expect(findDenoConfig(dir)).toBe("deno.jsonc");
    expect(readDenoDependencies(dir)).toEqual({ "@oak/oak": "^17", zod: "^4" });
  });

  it("copes with a config without imports or with an import map without imports", () => {
    expect(
      readDenoDependencies(
        makeDir({ "deno.json": '{"importMap": "m.json"}', "m.json": "{}" }),
      ),
    ).toEqual({});
  });

  it("rejects invalid JSON and JSON that is not an object", () => {
    expect(() =>
      readDenoDependencies(makeDir({ "deno.json": "{bad" })),
    ).toThrow(/deno\.json is not valid JSON\./);
    expect(() => readDenoDependencies(makeDir({ "deno.json": "[]" }))).toThrow(
      /deno\.json must contain a JSON object\./,
    );
  });
});

describe("Deno projects", () => {
  it("uses the Deno imports as dependencies without a package.json", () => {
    expect(readProjectManifest(makeDir({ "deno.json": OAK }))).toEqual({
      dependencies: {
        "@oak/oak": "^17.1.0",
        "@std/assert": "^1",
        zod: "^4.1.0",
      },
    });
  });

  it("adds the Deno imports to package.json, which wins on conflicts", () => {
    const dir = makeProject(
      { name: "app", dependencies: { zod: "^4.2.0" } },
      { "deno.json": OAK },
    );
    expect(readProjectManifest(dir)).toEqual({
      name: "app",
      dependencies: {
        "@oak/oak": "^17.1.0",
        "@std/assert": "^1",
        zod: "^4.2.0",
      },
    });
    const noDeps = makeProject({ name: "app" }, { "deno.json": OAK });
    expect(readProjectManifest(noDeps).dependencies).toEqual({
      "@oak/oak": "^17.1.0",
      "@std/assert": "^1",
      zod: "^4.1.0",
    });
  });

  it("reads package.json alone, and explains when there is neither file", () => {
    expect(readProjectManifest(makeProject({ name: "plain" }))).toEqual({
      name: "plain",
    });
    expect(() => readProjectManifest(makeDir({}))).toThrow(
      /No package.json or deno.json found in/,
    );
  });

  it("counts as TypeScript", () => {
    expect(usesTypeScript(makeDir({ "deno.jsonc": "{}" }), {})).toBe(true);
  });

  it("picks deno from the config, deno.lock or the runtime, after other lockfiles", () => {
    expect(
      detectPackageManager(
        makeDir({ "deno.json": "{}" }),
        {},
        undefined,
        false,
      ),
    ).toBe("deno");
    expect(
      detectPackageManager(
        makeProject({}, { "deno.lock": "{}" }),
        {},
        undefined,
        false,
      ),
    ).toBe("deno");
    expect(detectPackageManager(makeProject({}), {}, undefined, true)).toBe(
      "deno",
    );
    expect(
      detectPackageManager(
        makeProject({}, { "deno.json": "{}", "package-lock.json": "{}" }),
        {},
        undefined,
        false,
      ),
    ).toBe("npm");
    expect(detectPackageManager(makeProject({}), {}, "pnpm/9", false)).toBe(
      "pnpm",
    );
  });

  it("plans an Oak setup with deno add and npm: specifiers", async () => {
    const plan = await planInit(
      optionsFor(makeDir({ "deno.json": OAK })),
      createFakeIO(),
    );
    expect(plan.framework).toBe("oak");
    expect(plan.validator).toBe("zod");
    expect(plan.packageManager).toBe("deno");
    expect(plan.installCommand).toEqual({
      command: "deno",
      args: [
        "add",
        "npm:@wthek/oak-middleware@^2.0.0",
        "npm:http-error-kit@^2.0.0",
        "npm:@wthek/zod-transformer@^2.0.0",
      ],
    });
    expect(plan.recipeFile).toEqual({
      exists: false,
      path: ".wthek/error-handling.oak.zod.ts",
      typescript: true,
    });
  });

  it("writes the setup file with the deno add step", async () => {
    const dir = makeDir({ "deno.json": OAK });
    const io = createFakeIO();
    await runInit(
      optionsFor(dir, { mcp: false, rules: false, skill: false, yes: true }),
      io,
    );
    expect(io.commands[0].command).toBe("deno");
    expect(read(dir, ".wthek/error-handling.oak.zod.ts")).toContain(
      "//   1. Install dependencies: deno add npm:@wthek/oak-middleware@^2.0.0 npm:http-error-kit@^2.0.0 npm:@wthek/zod-transformer@^2.0.0 npm:zod",
    );
  });

  it("finds 1.x packages in the imports", async () => {
    const dir = makeDir({
      "deno.json": JSON.stringify({
        imports: {
          "@oak/oak": "jsr:@oak/oak@^17",
          "http-error-kit": "npm:http-error-kit@^1.7.0",
          "@wthek/oak-middleware": "npm:@wthek/oak-middleware@^2.0.0",
        },
      }),
    });
    const plan = await planInit(optionsFor(dir), createFakeIO());
    expect(plan.outdated).toEqual([
      { name: "http-error-kit", source: "package.json", version: "^1.7.0" },
    ]);
    const io = createFakeIO();
    const result = runDetect(optionsFor(dir, { json: true }), io);
    expect(result.packageManager).toBe("deno");
    expect(result.outdatedPackages).toHaveLength(1);
  });
});
