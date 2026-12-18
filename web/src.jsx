import React, { useCallback, useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { CheckCircle2, X } from "lucide-react";
import "./style.css";
import "./mobile.css";
import "./stitch.css";
import {
  findMetaMaskProvider,
  signInWithWallet,
  walletErrorMessage,
} from "./wallet.js";
import {
  AccountPage,
  AboutPage,
  CatalogPage,
  DetailPage,
  ExchangePage,
  LandingPage,
  LearningPage,
  LessonPage,
  PublishPage,
  StitchFooter,
  StitchHeader,
  courseArtwork,
} from "./stitch-ui.jsx";

const categories = [
  "全部课程",
  "区块链基础",
  "智能合约",
  "DeFi",
  "NFT",
  "DApp 开发",
];
async function api(url, options = {}) {
  let a = localStorage.getItem("w3_address");
  let r = await fetch("/api" + url, {
    ...options,
    credentials: "same-origin",
    headers: {
      ...(options.body instanceof FormData
        ? {}
        : { "Content-Type": "application/json" }),
      ...(a ? { "X-Wallet-Address": a } : {}),
      ...options.headers,
    },
  });
  let j = await r.json().catch(() => ({}));
  if (!r.ok) throw Error(j.error || "请求失败");
  return j;
}
function App() {
  const [courses, setCourses] = useState([]),
    [config, setConfig] = useState(null),
    [page, S] = useState("landing"),
    [cat, C] = useState("全部课程"),
    [query, Q] = useState(""),
    [wallet, W] = useState(() => localStorage.getItem("w3_address") || ""),
    [me, M] = useState(null),
    [focus, F] = useState(null),
    [notice, N] = useState(""),
    [busy, B] = useState(""),
    [amount, A] = useState("10"),
    [reverse, R] = useState(false),
    [showMenu, T] = useState(false),
    [progress, P] = useState(0),
    [levelFilter, LF] = useState("全部难度"),
    [sortBy, SB] = useState("学院推荐");
  const lastProgress = useRef(0),
    video = useRef(null);
  const refresh = useCallback(async () => {
    try {
      const x = await api("/courses");
      setCourses(x);
    } catch {}
  }, []);
  const profile = useCallback(async () => {
    try {
      const value = await api("/me");
      M(value);
      setCourses((items) =>
        items.map((c) => ({
          ...c,
          purchased: value.enrolled?.includes(String(c.id)) ?? c.purchased,
        })),
      );
    } catch {
      M(null);
      localStorage.removeItem("w3_session");
      localStorage.removeItem("w3_address");
      W("");
    }
  }, []);
  useEffect(() => {
    Promise.all([api("/config").then(setConfig), refresh()]);
  }, [refresh]);
  useEffect(() => {
    if (wallet) profile();
  }, [wallet, profile]);
  useEffect(() => {
    let t;
    if (notice) t = setTimeout(() => N(""), 3800);
    return () => clearTimeout(t);
  }, [notice]);
  useEffect(() => {
    const provider = findMetaMaskProvider();
    const h = () =>
      provider?.request({ method: "eth_accounts" }).then((a) => {
        if (a[0]?.toLowerCase() !== wallet.toLowerCase()) {
          localStorage.removeItem("w3_session");
          localStorage.removeItem("w3_address");
          W(a[0] || "");
          M(null);
        }
      });
    provider?.on?.("accountsChanged", h);
    return () => provider?.removeListener?.("accountsChanged", h);
  }, [wallet]);
  async function connect() {
    let provider;
    try {
      let c = config || (await api("/config"));
      provider = findMetaMaskProvider();
      const address = await signInWithWallet({
        provider,
        config: c,
        fetchChallenge: async (account) =>
          api("/auth/challenge", {
            method: "POST",
            body: JSON.stringify({ address: account }),
          }),
        signMessage: async (account, message) => {
          const { BrowserProvider } = await import("ethers");
          const signer = await new BrowserProvider(provider).getSigner(account);
          return signer.signMessage(message);
        },
        verifySignature: async (account, signature) =>
          api("/auth/verify", {
            method: "POST",
            body: JSON.stringify({ address: account, signature }),
          }),
        onStep: (step) => {
          B("wallet:" + step);
          if (step === "sign")
            N("签名请求已发出。请查看 MetaMask 待处理窗口。此登录签名不会消耗 Gas。");
        },
      });
      localStorage.setItem("w3_address", address);
      W(address);
      await refresh();
      await profile();
      N("身份验证通过。欢迎来到 Web3 大学。");
    } catch (e) {
      N(walletErrorMessage(e));
    } finally {
      B("");
    }
  }
  async function demoFunds() {
    B("faucet");
    try {
      await api("/faucet", { method: "POST", body: "{}" });
      await profile();
      N("已领取一次性本地测试币。");
    } catch (e) {
      N(e.message);
    } finally {
      B("");
    }
  }
  async function tx(kind, c) {
    const provider = findMetaMaskProvider();
    if (!provider || !wallet) return connect();
    if (!config) return;
    B(kind + c.id);
    try {
      let chain = await provider.request({ method: "eth_chainId" });
      if (chain !== "0x" + Number(config.chainId).toString(16))
        throw Error("请切换至 Chain ID 31337 本地测试网络。");
      let { BrowserProvider, Contract } = await import("ethers"),
        signer = await new BrowserProvider(provider).getSigner(wallet),
        token = new Contract(
          config.yd,
          ["function approve(address,uint256) returns(bool)"],
          signer,
        ),
        uni = new Contract(
          config.university,
          ["function buy(uint256)"],
          signer,
        );
      await (await token.approve(config.university, c.price)).wait();
      let t = await uni.buy(c.id);
      N("请在 MetaMask 中确认买课交易。");
      await t.wait();
      F({ ...c, purchased: true });
      await profile();
      await refresh();
      N("课程已在链上确认，讲师已收到 YD。");
      S("learn");
    } catch (e) {
      N(e.shortMessage || e.message);
    } finally {
      B("");
    }
  }
  async function swap() {
    if (!wallet) return connect();
    const provider = findMetaMaskProvider();
    if (!provider) return connect();
    B("swap");
    try {
      let chain = await provider.request({ method: "eth_chainId" });
      if (chain !== "0x" + Number(config.chainId).toString(16))
        throw Error("请先切换到 31337 本地测试网络。");
      let { BrowserProvider, Contract, parseUnits, parseEther } =
          await import("ethers"),
        signer = await new BrowserProvider(provider).getSigner(wallet),
        token = new Contract(
          reverse ? config.yd : config.usdc,
          ["function approve(address,uint256) returns(bool)"],
          signer,
        ),
        pool = new Contract(
          config.pool,
          ["function swap(bool,uint256)"],
          signer,
        ),
        n = Number(amount);
      if (!Number.isFinite(n) || n <= 0 || n > 10000)
        throw Error("请输入 0.01 至 10,000 之间的兑换金额。");
      let value = reverse ? parseEther(String(n)) : parseUnits(String(n), 6);
      if (reverse && value % (10n * 10n ** 12n) !== 0n)
        throw Error("YD 换 USDC 时，金额必须是 10 YD 的整数倍。");
      let payout = reverse
        ? parseUnits(String(n / 10), 6)
        : parseEther(String(n * 10));
      if (
        reverse ? BigInt(me?.usdc || 0) < payout : BigInt(me?.yd || 0) < payout
      )
        throw Error("兑换池流动性不足。请减小兑换金额。");
      await (await token.approve(config.pool, value)).wait();
      let t = await pool.swap(!reverse, value);
      await t.wait();
      await profile();
      N("代币兑换已上链确认。");
    } catch (e) {
      N(e.shortMessage || e.message);
    } finally {
      B("");
    }
  }
  async function publish(e) {
    e.preventDefault();
    B("publish");
    try {
      let form = new FormData(e.currentTarget),
        x = await api("/courses/publish", { method: "POST", body: form });
      await refresh();
      await profile();
      F(x.course);
      S("detail");
      N("课程已登记上链，讲师获得 20 YD。");
    } catch (e) {
      N(e.message);
    } finally {
      B("");
    }
  }
  async function mark(videoElement, c) {
    if (
      !videoElement.duration ||
      videoElement.currentTime - lastProgress.current < 5
    )
      return;
    lastProgress.current = videoElement.currentTime;
    try {
      let x = await api("/progress/" + c.id, {
        method: "POST",
        body: JSON.stringify({
          duration: videoElement.duration,
          currentTime: videoElement.currentTime,
        }),
      });
      P(x.percent || 100);
      if (x.completed) {
        await profile();
        S("learn");
        N("课程已完成。5 YD 奖励及 ERC-721 证书已签发。");
      }
    } catch (e) {
      N(e.message);
    }
  }
  async function disconnect() {
    try {
      await api("/logout", { method: "POST", body: "{}" });
    } catch {}
    localStorage.removeItem("w3_address");
    W("");
    M(null);
    N("已退出钱包连接。");
  }
  const owned = (c) =>
    c.purchased || courses.find((x) => x.id === c.id)?.purchased;
  const listed = courses
    .filter(
      (c) =>
        (cat === "全部课程" || c.category === cat) &&
        (levelFilter === "全部难度" || c.level === levelFilter) &&
        (!query ||
          [c.title, c.description, c.instructor]
            .join("")
            .toLowerCase()
            .includes(query.toLowerCase())),
    )
    .toSorted((a, b) => {
      if (sortBy === "价格从低到高")
        return BigInt(a.price) < BigInt(b.price) ? -1 : 1;
      if (sortBy === "价格从高到低")
        return BigInt(a.price) > BigInt(b.price) ? -1 : 1;
      if (sortBy === "课程名称") return a.title.localeCompare(b.title, "zh-CN");
      return Number(a.id) - Number(b.id);
    });
  const myCourses = courses.filter(
    (c) => owned(c) || me?.completed?.includes(String(c.id)),
  );
  function enterLesson(c) {
    if (!owned(c)) {
      N("请先购买课程，再进入课堂。");
      return;
    }
    F(c);
    P(0);
    lastProgress.current = 0;
    S("lesson");
  }
  function open(c) {
    F(c);
    P(0);
    lastProgress.current = 0;
    S("detail");
  }
  function navigate(name) {
    S(name);
    F(null);
    T(false);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }
  return (
    <div className="stitch-app">
      <StitchHeader
        page={page}
        wallet={wallet}
        busy={busy}
        showMenu={showMenu}
        onToggleMenu={() => T(!showMenu)}
        onNavigate={navigate}
        onConnect={connect}
      />
      <main className="stitch-main">
        {page === "landing" && (
          <LandingPage
            courses={courses}
            assetFor={courseArtwork}
            categories={categories}
            selectedCategory={cat}
            onSelectCategory={(category) => {
              C(category);
              navigate("home");
            }}
            onExplore={() => navigate("home")}
            onOpen={open}
            onNavigate={navigate}
            onConnect={connect}
          />
        )}
        {page === "home" && (
          <CatalogPage
            courses={listed}
            assetFor={courseArtwork}
            onOpen={open}
            owned={owned}
            categories={categories}
            cat={cat}
            setCat={C}
            query={query}
            setQuery={Q}
            level={levelFilter}
            setLevel={LF}
            sort={sortBy}
            setSort={SB}
          />
        )}
        {page === "detail" && focus && (
          <DetailPage
            course={focus}
            image={courseArtwork(focus)}
            owned={owned(focus)}
            canAfford={Boolean(
              me && BigInt(me.yd || 0) >= BigInt(focus.price || 0),
            )}
            faucet={demoFunds}
            enroll={() => (wallet ? tx("buy", focus) : connect())}
            busy={busy}
            back={() => navigate("home")}
            study={() => enterLesson(focus)}
            onExchange={() => navigate("exchange")}
          />
        )}
        {page === "learn" && (
          <LearningPage
            courses={myCourses}
            certificates={me?.certificates || []}
            completed={me?.completed || []}
            wallet={wallet}
            assetFor={courseArtwork}
            onExplore={() => navigate("home")}
            onEnter={enterLesson}
            onAccount={() => navigate("account")}
            onConnect={connect}
          />
        )}
        {page === "lesson" && focus && (
          <LessonPage
            course={focus}
            me={me}
            video={video}
            progress={progress}
            mark={mark}
            back={() => navigate("learn")}
            onNotice={N}
          />
        )}
        {page === "exchange" && (
          <ExchangePage
            wallet={wallet}
            me={me}
            config={config}
            amountValue={amount}
            setAmount={A}
            reverse={reverse}
            setReverse={R}
            busy={busy}
            onSwap={swap}
            onFaucet={demoFunds}
          />
        )}
        {page === "studio" && (
          <PublishPage
            wallet={wallet}
            busy={busy}
            categories={categories}
            onSubmit={publish}
          />
        )}
        {page === "account" && (
          <AccountPage
            wallet={wallet}
            me={me}
            courses={myCourses}
            certificates={me?.certificates || []}
            busy={busy}
            onConnect={connect}
            onRefresh={profile}
            onDisconnect={disconnect}
            onFaucet={demoFunds}
            onEnter={enterLesson}
            onExplore={() => navigate("home")}
          />
        )}
        {page === "about" && (
          <AboutPage onExplore={() => navigate("home")} onNavigate={navigate} />
        )}
      </main>
      <StitchFooter onNavigate={navigate} />
      {notice && (
        <div className="stitch-toast" role="status">
          <CheckCircle2 size={17} />
          <span>{notice}</span>
          <button aria-label="关闭提示" onClick={() => N("")}>
            <X size={14} />
          </button>
        </div>
      )}
    </div>
  );
}

createRoot(document.getElementById("root")).render(<App />);
