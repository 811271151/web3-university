import solc from "solc";
import fs from "node:fs";
import { createAssets } from "./assets.js";

createAssets();

const sources = Object.fromEntries(
  fs
    .readdirSync("contracts")
    .filter((n) => n.endsWith(".sol"))
    .map((name) => [
      name,
      { content: fs.readFileSync("contracts/" + name, "utf8") },
    ]),
);
const output = JSON.parse(
  solc.compile(
    JSON.stringify({
      language: "Solidity",
      sources,
      settings: {
        optimizer: { enabled: true, runs: 200 },
        evmVersion: "shanghai",
        outputSelection: { "*": { "*": ["abi", "evm.bytecode.object"] } },
      },
    }),
    {
      import(name) {
        try {
          return { contents: fs.readFileSync("node_modules/" + name, "utf8") };
        } catch {
          return { error: "Missing dependency: " + name };
        }
      },
    },
  ),
);
if (output.errors?.some((x) => x.severity === "error"))
  throw Error(output.errors.map((e) => e.formattedMessage).join("\n"));
export const artifacts = Object.assign(
  {},
  ...Object.keys(sources).map((k) => output.contracts[k]),
);
fs.mkdirSync("artifacts", { recursive: true });
fs.writeFileSync("artifacts/contracts.json", JSON.stringify(artifacts));
console.log("Compiled", Object.keys(artifacts).join(", "));
