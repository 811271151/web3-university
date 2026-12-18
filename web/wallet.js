const REQUEST_TIMEOUT_MS = 120_000;

export function findMetaMaskProvider(windowObject = window) {
  const injected = windowObject.ethereum;
  if (!injected) return null;
  if (Array.isArray(injected.providers)) {
    return injected.providers.find((provider) => provider.isMetaMask) || null;
  }
  return injected.isMetaMask ? injected : null;
}

export function walletErrorMessage(error) {
  switch (Number(error?.code)) {
    case 4001:
      return "你已在 MetaMask 取消请求。如需继续，请重新连接并签名。";
    case 4100:
      return "MetaMask 尚未授权此网站访问账户。请点击连接并在钱包中授权。";
    case 4900:
      return "MetaMask 暂时未连接网络。请打开钱包检查网络后重试。";
    case 4901:
      return "MetaMask 没有切换到课程所需的本地网络。请在钱包中确认切换。";
    case 4902:
      return "MetaMask 无法添加本地课程网络。请检查课程服务器是否正在运行。";
    case -32002:
      return "MetaMask 已有一个待处理请求。请打开钱包处理或取消该请求，再重试。";
    default:
      if (error?.name === "WalletRequestTimeout") {
        return "等待 MetaMask 响应超时。请打开钱包确认连接或签名，然后再重试。";
      }
      return (
        error?.shortMessage || error?.message || "MetaMask 操作失败，请重试。"
      );
  }
}

function withWalletTimeout(promise, label, timeoutMs) {
  let timer;
  return Promise.race([
    promise,
    new Promise((_, reject) => {
      timer = setTimeout(() => {
        const error = new Error(`等待 ${label} 超时。`);
        error.name = "WalletRequestTimeout";
        reject(error);
      }, timeoutMs);
    }),
  ]).finally(() => clearTimeout(timer));
}

export async function signInWithWallet({
  provider,
  config,
  fetchChallenge,
  signMessage,
  verifySignature,
  onStep = () => {},
  timeoutMs = REQUEST_TIMEOUT_MS,
}) {
  if (!provider?.request)
    throw new Error("未找到 MetaMask。请先安装并解锁钱包扩展。");

  onStep("accounts");
  const accounts = await withWalletTimeout(
    provider.request({ method: "eth_requestAccounts" }),
    "MetaMask 账户连接",
    timeoutMs,
  );
  const address = accounts?.[0];
  if (!address)
    throw new Error("MetaMask 尚未返回账户。请在钱包中选择一个账户后重试。");

  const chainId = `0x${Number(config.chainId).toString(16)}`;
  onStep("network");
  let currentChain = await withWalletTimeout(
    provider.request({ method: "eth_chainId" }),
    "MetaMask 网络检查",
    timeoutMs,
  );

  if (currentChain.toLowerCase() !== chainId.toLowerCase()) {
    try {
      await withWalletTimeout(
        provider.request({
          method: "wallet_switchEthereumChain",
          params: [{ chainId }],
        }),
        "切换本地测试网络",
        timeoutMs,
      );
    } catch (error) {
      if (Number(error?.code) !== 4902) throw error;
      await withWalletTimeout(
        provider.request({
          method: "wallet_addEthereumChain",
          params: [
            {
              chainId,
              chainName: "Web3 University Local",
              nativeCurrency: { name: "Ether", symbol: "ETH", decimals: 18 },
              rpcUrls: [config.rpcUrl],
            },
          ],
        }),
        "添加本地测试网络",
        timeoutMs,
      );
      await withWalletTimeout(
        provider.request({
          method: "wallet_switchEthereumChain",
          params: [{ chainId }],
        }),
        "切换到刚添加的本地测试网络",
        timeoutMs,
      );
    }
  }

  currentChain = await withWalletTimeout(
    provider.request({ method: "eth_chainId" }),
    "本地网络确认",
    timeoutMs,
  );
  if (currentChain.toLowerCase() !== chainId.toLowerCase()) {
    throw new Error(
      "MetaMask 尚未切换到课程本地网络。请在钱包顶部选择 Web3 University Local 后重试。",
    );
  }

  onStep("network-check");
  const deployedCode = await withWalletTimeout(
    provider.request({
      method: "eth_getCode",
      params: [config.yd, "latest"],
    }),
    "本地课程合约检查",
    Math.min(timeoutMs, 8_000),
  );
  if (!deployedCode || deployedCode === "0x" || deployedCode === "0x0") {
    throw new Error(
      "当前 MetaMask 网络虽是 Chain ID 31337，但不是运行课程的本机节点。请停止其他本地链，并把 MetaMask 的 Web3 University Local RPC 指向 http://127.0.0.1:8545。",
    );
  }

  const challenge = await fetchChallenge(address);
  onStep("sign");
  const signature = await withWalletTimeout(
    signMessage(address, challenge.message),
    "MetaMask 消息签名",
    timeoutMs,
  );

  onStep("verify");
  await verifySignature(address, signature);
  return address;
}
