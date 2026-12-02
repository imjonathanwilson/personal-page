import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const FRAMEWORK_MESSAGE = "lib/adventure must stay framework- and platform-free.";

const frameworkPatterns = [
  { group: ["react", "react-dom", "react/*", "react-dom/*"], message: FRAMEWORK_MESSAGE },
  { group: ["next", "next/*"], message: FRAMEWORK_MESSAGE },
  { group: ["three", "three/*", "@react-three/*"], message: FRAMEWORK_MESSAGE },
  { group: ["@/*"], message: `${FRAMEWORK_MESSAGE} Use relative imports with .ts extensions.` },
];

const nodeBuiltinPatterns = [
  {
    group: ["node:*", "fs", "fs/*", "path", "path/*", "readline", "readline/*", "process", "child_process", "os"],
    message: FRAMEWORK_MESSAGE,
  },
];

const BROWSER_GLOBALS = ["window", "document", "localStorage", "sessionStorage", "navigator"];
const NONDETERMINISTIC_MESSAGE = "lib/adventure engine code must be deterministic and I/O free.";

const restrictedGlobals = [
  ...BROWSER_GLOBALS.map((name) => ({ name, message: FRAMEWORK_MESSAGE })),
  ...["crypto", "process", "Buffer", "setTimeout", "setInterval", "globalThis", "performance", "Intl"].map((name) => ({
    name,
    message: NONDETERMINISTIC_MESSAGE,
  })),
];

const restrictedProperties = [
  { object: "Math", property: "random", message: "Use the engine's seeded rng." },
  { object: "Date", property: "now", message: NONDETERMINISTIC_MESSAGE },
  { object: "performance", property: "now", message: NONDETERMINISTIC_MESSAGE },
];

const restrictedSyntax = [
  {
    selector: "NewExpression[callee.name='Date'][arguments.length=0]",
    message: NONDETERMINISTIC_MESSAGE,
  },
  {
    selector: "CallExpression[callee.name='Date']",
    message: NONDETERMINISTIC_MESSAGE,
  },
];

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
  ]),
  {
    files: ["lib/adventure/**/*.ts"],
    rules: {
      "no-restricted-imports": [
        "error",
        { patterns: [...frameworkPatterns, ...nodeBuiltinPatterns] },
      ],
      "no-restricted-globals": ["error", ...restrictedGlobals],
      "no-restricted-properties": ["error", ...restrictedProperties],
      "no-restricted-syntax": ["error", ...restrictedSyntax],
    },
  },
  {
    // The CLI entry point and the tests run under Node and may use its built-ins.
    files: ["lib/adventure/cli.ts", "lib/adventure/**/__tests__/**/*.ts", "lib/adventure/**/*.test.ts"],
    rules: {
      "no-restricted-imports": ["error", { patterns: frameworkPatterns }],
      "no-restricted-globals": "off",
      "no-restricted-properties": "off",
      "no-restricted-syntax": "off",
    },
  },
]);

export default eslintConfig;
