import * as fs from "fs";
import * as os from "os";
import * as path from "path";
import {
  detectPackageManager,
  parsePackageManager,
  readDependencyNames,
  readPackageJson,
  usesTypeScript,
} from "../src/core/project.core";
import { makeProject } from "./helpers";

describe("project", () => {
  describe("readPackageJson", () => {
    it("reads and parses package.json", () => {
      const dir = makeProject({ name: "app" });
      expect(readPackageJson(dir)).toEqual({ name: "app" });
    });

    it("explains a missing package.json", () => {
      const dir = fs.mkdtempSync(path.join(os.tmpdir(), "wthek-cli-"));
      expect(() => readPackageJson(dir)).toThrow(
        /No package.json or deno.json found in/,
      );
    });

    it("rejects invalid JSON", () => {
      expect(() => readPackageJson(makeProject("{nope"))).toThrow(
        /is not valid JSON/,
      );
    });

    it("rejects JSON that is not an object", () => {
      expect(() => readPackageJson(makeProject("[1]"))).toThrow(
        /must contain a JSON object/,
      );
    });
  });

  describe("readDependencyNames", () => {
    it("collects unique names across every dependency field", () => {
      expect(
        readDependencyNames({
          dependencies: { express: "^5" },
          devDependencies: { express: "^5", typescript: "^5" },
          optionalDependencies: { zod: "^3" },
          peerDependencies: "invalid",
        }).sort(),
      ).toEqual(["express", "typescript", "zod"]);
    });
  });

  describe("usesTypeScript", () => {
    it("is true with a tsconfig.json", () => {
      const dir = makeProject({}, { "tsconfig.json": "{}" });
      expect(usesTypeScript(dir, {})).toBe(true);
    });

    it("is true with a typescript dependency", () => {
      const dir = makeProject({});
      expect(
        usesTypeScript(dir, { devDependencies: { typescript: "^5" } }),
      ).toBe(true);
    });

    it("is false otherwise", () => {
      expect(usesTypeScript(makeProject({}), {})).toBe(false);
    });
  });

  describe("parsePackageManager", () => {
    it("accepts names with and without versions", () => {
      expect(parsePackageManager("pnpm@9.1.0")).toBe("pnpm");
      expect(parsePackageManager(" Yarn ")).toBe("yarn");
    });

    it("returns undefined for unknown or missing names", () => {
      expect(parsePackageManager("deno@2.5.0")).toBe("deno");
      expect(parsePackageManager("vlt")).toBeUndefined();
      expect(parsePackageManager()).toBeUndefined();
    });
  });

  describe("detectPackageManager", () => {
    it("prefers the packageManager field", () => {
      const dir = makeProject({}, { "yarn.lock": "" });
      expect(
        detectPackageManager(dir, { packageManager: "pnpm@9.0.0" }, "npm/10"),
      ).toBe("pnpm");
    });

    it("falls back to lockfiles when packageManager is unsupported or not a string", () => {
      const dir = makeProject({}, { "bun.lockb": "" });
      expect(
        detectPackageManager(dir, { packageManager: "vlt@1" }, undefined),
      ).toBe("bun");
      expect(detectPackageManager(dir, { packageManager: 1 }, undefined)).toBe(
        "bun",
      );
    });

    it("checks lockfiles in priority order", () => {
      const dir = makeProject(
        {},
        { "package-lock.json": "{}", "yarn.lock": "" },
      );
      expect(detectPackageManager(dir, {}, undefined)).toBe("yarn");
    });

    it("uses the user agent of the launching tool", () => {
      expect(
        detectPackageManager(makeProject({}), {}, "pnpm/9.0.0 npm/? node/v22"),
      ).toBe("pnpm");
    });

    it("defaults to npm", () => {
      const previous = process.env.npm_config_user_agent;
      delete process.env.npm_config_user_agent;
      try {
        expect(detectPackageManager(makeProject({}), {})).toBe("npm");
      } finally {
        process.env.npm_config_user_agent = previous;
      }
      expect(detectPackageManager(makeProject({}), {}, "unknown/1.0")).toBe(
        "npm",
      );
    });

    it("reads npm_config_user_agent by default", () => {
      const previous = process.env.npm_config_user_agent;
      process.env.npm_config_user_agent = "bun/1.1.0";
      try {
        expect(detectPackageManager(makeProject({}), {})).toBe("bun");
      } finally {
        process.env.npm_config_user_agent = previous;
      }
    });
  });
});
