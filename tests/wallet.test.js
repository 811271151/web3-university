import test from "node:test";
import assert from "node:assert/strict";
import {
  findMetaMaskProvider,
  signInWithWallet,
  walletErrorMessage,
} from "../web/wallet.js";

const address = "0x0000000000000000000000000000000000001234";
const config = {
  chainId: 31337,
  rpcUrl: "http://127.0.0.1:8545",
  yd: "0x0000000000000000000000000000000000005678",
};

test("selects the MetaMask provider when multiple wallets are injected", () => {
  const metaMask = { isMetaMask: true };
  const otherWallet = { isCoinbaseWallet: true };
  assert.equal(
    findMetaMaskProvider({ ethereum: { providers: [otherWallet, metaMask] } }),
    metaMask,
  );
  assert.equal(findMetaMaskProvider({ ethereum: otherWallet }), null);
});

test("connects, switches to the local chain, signs, and verifies in order", async () => {
  let chainId = "0x1";
  const requests = [];
  const provider = {
    request: async ({ method, params }) => {
      requests.push(method);
      if (method === "eth_requestAccounts") return [address];
      if (method === "eth_chainId") return chainId;
      if (method === "wallet_switchEthereumChain") {
        chainId = params[0].chainId;
        return null;
      }
      if (method === "eth_getCode") return "0x6000";
      throw Error("Unexpected method " + method);
    },
  };
  const steps = [];
  const calls = [];
  const result = await signInWithWallet({
    provider,
    config,
    fetchChallenge: async (account) => {
      calls.push(["challenge", account]);
      return { message: "登录 Web3 大学 · 随机数 123" };
    },
    signMessage: async (account, message) => {
      calls.push(["sign", account, message]);
      return "signature";
    },
    verifySignature: async (account, signature) => {
      calls.push(["verify", account, signature]);
    },
    onStep: (step) => steps.push(step),
  });

  assert.equal(result, address);
  assert.deepEqual(steps, [
    "accounts",
    "network",
    "network-check",
    "sign",
    "verify",
  ]);
  assert.deepEqual(requests, [
    "eth_requestAccounts",
    "eth_chainId",
    "wallet_switchEthereumChain",
    "eth_chainId",
    "eth_getCode",
  ]);
  assert.deepEqual(calls, [
    ["challenge", address],
    ["sign", address, "登录 Web3 大学 · 随机数 123"],
    ["verify", address, "signature"],
  ]);
});

test("adds and then selects the local chain when the wallet does not know it", async () => {
  let chainId = "0x1";
  let firstSwitch = true;
  const requests = [];
  const provider = {
    request: async ({ method, params }) => {
      requests.push(method);
      if (method === "eth_requestAccounts") return [address];
      if (method === "eth_chainId") return chainId;
      if (method === "wallet_switchEthereumChain" && firstSwitch) {
        firstSwitch = false;
        throw Object.assign(new Error("Unknown chain"), { code: 4902 });
      }
      if (method === "wallet_addEthereumChain") return null;
      if (method === "wallet_switchEthereumChain") {
        chainId = params[0].chainId;
        return null;
      }
      if (method === "eth_getCode") return "0x6000";
      throw Error("Unexpected method " + method);
    },
  };
  await signInWithWallet({
    provider,
    config,
    fetchChallenge: async () => ({ message: "challenge" }),
    signMessage: async () => "signature",
    verifySignature: async () => {},
  });
  assert.deepEqual(requests, [
    "eth_requestAccounts",
    "eth_chainId",
    "wallet_switchEthereumChain",
    "wallet_addEthereumChain",
    "wallet_switchEthereumChain",
    "eth_chainId",
    "eth_getCode",
  ]);
});

test("explains when Chain ID 31337 points at a different local node", async () => {
  const provider = {
    request: async ({ method }) => {
      if (method === "eth_requestAccounts") return [address];
      if (method === "eth_chainId") return "0x7a69";
      if (method === "eth_getCode") return "0x";
      throw Error("Unexpected method " + method);
    },
  };
  await assert.rejects(
    signInWithWallet({
      provider,
      config,
      fetchChallenge: async () => assert.fail("must not request a challenge"),
      signMessage: async () => assert.fail("must not sign"),
      verifySignature: async () => assert.fail("must not verify"),
    }),
    /不是运行课程的本机节点/,
  );
});

test("turns common MetaMask states into actionable messages", () => {
  assert.match(walletErrorMessage({ code: 4001 }), /取消请求/);
  assert.match(walletErrorMessage({ code: -32002 }), /待处理请求/);
  assert.match(walletErrorMessage({ name: "WalletRequestTimeout" }), /超时/);
});
