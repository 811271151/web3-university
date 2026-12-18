import { spawn } from "node:child_process";
import { once } from "node:events";
import { setTimeout as delay } from "node:timers/promises";
import fs from "node:fs";
import path from "node:path";
import { JsonRpcProvider, ContractFactory, Contract, parseEther } from "ethers";
import { artifacts } from "./compile.js";
import { lessons } from "./lessons.js";

export async function startChain(dir, port, origin) {
  const platform =
    process.platform + "-" + (process.arch === "x64" ? "amd64" : process.arch);
  const bin = path.resolve(
    "node_modules/@foundry-rs/anvil-" +
      platform +
      "/bin/anvil" +
      (process.platform === "win32" ? ".exe" : ""),
  );
  const requested = Number(process.env.CHAIN_PORT || port);
  const ports = process.env.CHAIN_PORT
    ? [requested]
    : Array.from({ length: 20 }, (_, i) => requested + i);
  let proc, rpc, chosen;
  for (const candidate of ports) {
    rpc = "http://127.0.0.1:" + candidate;
    let failure = "",
      diagnostic = "";
    proc = spawn(
      bin,
      [
        "--host",
        "127.0.0.1",
        "--port",
        String(candidate),
        "--chain-id",
        "31337",
        "--allow-origin",
        origin,
        "--silent",
        "--state",
        path.resolve(dir, "chain.json"),
        "--state-interval",
        "1",
      ],
      { windowsHide: true, stdio: ["ignore", "ignore", "pipe"] },
    );
    proc.stderr.on("data", (data) => {
      diagnostic += data.toString();
    });
    proc.on("error", (err) => {
      failure = err.message;
    });
    let ready = false;
    for (let i = 0; i < 120; i++) {
      await delay(100);
      if (failure || proc.exitCode !== null) break;
      try {
        const res = await fetch(rpc);
        if (res.status) {
          ready = true;
          break;
        }
      } catch {}
    }
    if (ready) {
      chosen = candidate;
      break;
    }
    if (proc.exitCode === null) proc.kill();
    if (
      process.env.CHAIN_PORT ||
      (failure &&
        !/address already in use|通常每个套接字地址/i.test(
          failure + " " + diagnostic,
        ))
    )
      throw Error(
        "Anvil failed on port " +
          candidate +
          ". " +
          failure +
          " " +
          diagnostic.trim(),
      );
  }
  if (!chosen)
    throw Error(
      "Could not start the local EVM on ports " + ports.join(", ") + ".",
    );
  port = chosen;
  const stop = () => proc.kill();
  process.on("exit", stop);
  const provider = new JsonRpcProvider(rpc, 31337, {
    staticNetwork: true,
    cacheTimeout: -1,
    pollingInterval: 100,
  });
  const admin = await provider.getSigner(0);
  const accounts = await provider.send("eth_accounts", []);
  const file = path.join(dir, "deployment.json");
  const addresses = fs.existsSync(file)
    ? JSON.parse(fs.readFileSync(file))
    : {};
  async function deploy(name, ...args) {
    const a = artifacts[name];
    if (addresses[name]) {
      if ((await provider.getCode(addresses[name])) === "0x")
        throw Error("Missing chain state: " + name);
      return new Contract(addresses[name], a.abi, admin);
    }
    const c = await new ContractFactory(
      a.abi,
      a.evm.bytecode.object,
      admin,
    ).deploy(...args);
    await c.waitForDeployment();
    addresses[name] = c.target;
    return c;
  }
  const yd = await deploy("YDToken");
  const usdc = await deploy("MockUSDC");
  const pool = await deploy("ExchangePool", usdc.target, yd.target);
  const university = await deploy("University", yd.target);
  addresses.Certificate = await university.certificate();
  const nft = new Contract(
    addresses.Certificate,
    artifacts.Certificate.abi,
    admin,
  );
  if (!fs.existsSync(file)) {
    await (await yd.transfer(pool.target, parseEther("5000000"))).wait();
    await (await usdc.transfer(pool.target, 500000000000n)).wait();
    // Retain 200,000 YD in the demo deployer so each wallet can claim its one-time faucet award.
    await (await yd.transfer(university.target, parseEther("4800000"))).wait();
    await delay(1200);
    fs.writeFileSync(file, JSON.stringify(addresses, null, 2));
  }
  if (
    (await university.courses(1).then((c) => c.instructor)) ===
    "0x0000000000000000000000000000000000000000"
  ) {
    for (let i = 0; i < lessons.length; i++) {
      const instructor = accounts[(i % 9) + 1];
      await (
        await university.publish(
          i + 1,
          instructor,
          parseEther(String(lessons[i][4])),
        )
      ).wait();
    }
  }
  return {
    accounts,
    addresses,
    rpc,
    provider,
    yd,
    usdc,
    pool,
    university,
    nft,
    admin,
    async close() {
      await delay(1200);
      provider.destroy();
      process.off("exit", stop);
      if (proc.exitCode === null) {
        const done = once(proc, "exit");
        stop();
        await done;
      }
    },
  };
}
