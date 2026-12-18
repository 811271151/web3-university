import React, { useState } from "react";
import {
  ArrowDownUp,
  ArrowRight,
  ArrowUpRight,
  Award,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  CircleHelp,
  Clock,
  Coins,
  FileText,
  Film,
  GraduationCap,
  KeyRound,
  LoaderCircle,
  LockKeyhole,
  Menu,
  Play,
  Search,
  ShieldCheck,
  Sparkles,
  Wallet,
  X,
} from "lucide-react";

const walletSteps = {
  accounts: "等待 MetaMask 连接",
  network: "检查或切换网络",
  "network-check": "检查课程节点",
  sign: "等待 MetaMask 签名",
  verify: "正在验证签名",
};

const navItems = [
  ["home", "课程发现"],
  ["learn", "我的学习"],
  ["exchange", "YD 兑换"],
  ["studio", "发布课程"],
  ["account", "个人资料"],
];

function shortAddress(value) {
  return value ? `${value.slice(0, 6)}…${value.slice(-4)}` : "未连接";
}

function amount(value, decimals = 18, digits = 2) {
  try {
    const raw = BigInt(value || 0);
    const unit = 10n ** BigInt(decimals);
    const whole = raw / unit;
    const fraction = ((raw % unit) * 10n ** BigInt(digits)) / unit;
    return `${whole.toLocaleString("zh-CN")}.${fraction
      .toString()
      .padStart(digits, "0")}`;
  } catch {
    return (0).toFixed(digits);
  }
}

export function courseArtwork(course) {
  if (course?.thumbnail?.startsWith("/assets/uploads/"))
    return course.thumbnail;
  const text = `${course?.title || ""} ${course?.category || ""}`.toLowerCase();
  if (/defi|amm|流动性|兑换/.test(text))
    return "/assets/stitch-course-defi.webp";
  if (/dao|治理|公共物品/.test(text)) return "/assets/stitch-course-dao.webp";
  if (/零知识|zk|nft|证书|安全/.test(text))
    return "/assets/stitch-course-cryptography.webp";
  if (/solidity|evm/.test(text))
    return "/assets/stitch-course-cryptography.webp";
  if (/erc|区块链基础/.test(text))
    return "/assets/stitch-course-book.webp";
  if (/dapp|应用开发/.test(text)) return "/assets/stitch-course-dao.webp";
  const images = [
    "/assets/stitch-course-book.webp",
    "/assets/stitch-course-cryptography.webp",
    "/assets/stitch-course-defi.webp",
    "/assets/stitch-course-dao.webp",
  ];
  return images[(Math.max(1, Number(course?.id) || 1) - 1) % images.length];
}

export function StitchHeader({
  page,
  wallet,
  busy,
  showMenu,
  onToggleMenu,
  onNavigate,
  onConnect,
}) {
  const active =
    page === "detail" ? "home" : page === "lesson" ? "learn" : page;
  const step = busy.startsWith("wallet:")
    ? walletSteps[busy.slice("wallet:".length)]
    : null;
  return (
    <header className="stitch-header">
      <button
        className="stitch-mobile-menu"
        aria-label="菜单"
        aria-expanded={showMenu}
        onClick={onToggleMenu}
      >
        {showMenu ? <X size={20} /> : <Menu size={20} />}
      </button>
      <button className="stitch-brand" onClick={() => onNavigate("landing")}>
        <span className="stitch-monogram">C</span>
        <span className="stitch-brand-copy">
          <b>the COMMON</b>
          <small>WEB3 UNIVERSITY</small>
        </span>
      </button>
      <nav
        className={`stitch-nav ${showMenu ? "is-open" : ""}`}
        aria-label="主导航"
      >
        {navItems.map(([name, label]) => (
          <button
            key={name}
            className={active === name ? "is-active" : ""}
            onClick={() => onNavigate(name)}
          >
            {label}
          </button>
        ))}
      </nav>
      <button
        className={`stitch-wallet ${wallet ? "is-connected" : ""}`}
        onClick={wallet ? () => onNavigate("account") : onConnect}
        disabled={!!busy}
      >
        {step ? (
          <LoaderCircle className="stitch-spin" size={16} />
        ) : (
          <Wallet size={16} />
        )}
        <span>{step || (wallet ? shortAddress(wallet) : "连接钱包")}</span>
        {!step && !wallet && <ArrowUpRight size={14} />}
      </button>
    </header>
  );
}

export function StitchFooter({ onNavigate }) {
  return (
    <footer className="stitch-footer">
      <div>
        <b>the COMMON · Web3 大学</b>
        <p>
          半中心化学习档案：课程媒体由平台托管，买课记录、YD 奖励与 ERC-721
          证书由智能合约存证。
        </p>
      </div>
      <nav aria-label="页脚导航">
        {navItems.map(([name, label]) => (
          <button key={name} onClick={() => onNavigate(name)}>
            {label}
          </button>
        ))}
      </nav>
    </footer>
  );
}

function SectionTitle({ kicker, title, description, action, onAction }) {
  return (
    <div className="stitch-section-title">
      <div>
        <span className="stitch-kicker">{kicker}</span>
        <h2>{title}</h2>
        {description && <p>{description}</p>}
      </div>
      {action && (
        <button className="stitch-text-link" onClick={onAction}>
          {action} <ArrowRight size={15} />
        </button>
      )}
    </div>
  );
}

function CourseCard({ course, image, onOpen, owned = false, compact = false }) {
  return (
    <article className={`stitch-course-card ${compact ? "is-compact" : ""}`}>
      <button className="stitch-course-image" onClick={() => onOpen(course)}>
        <img src={image} alt={`${course.title}课程视觉`} loading="lazy" />
        <span className="stitch-image-mark">THE COMMON · FIELD NOTES</span>
        <span className="stitch-image-arrow">
          <ArrowUpRight size={17} />
        </span>
      </button>
      <div className="stitch-course-body">
        <div className="stitch-course-meta">
          <span className="stitch-chip">{course.category}</span>
          <span>{course.level}</span>
        </div>
        <button className="stitch-course-title" onClick={() => onOpen(course)}>
          {course.title}
        </button>
        <p>{course.description}</p>
        <div className="stitch-course-instructor">
          <span>讲师：{course.instructor}</span>
          <span>结课奖励 5 YD + ERC-721</span>
        </div>
        <div className="stitch-course-bottom">
          <b>{amount(course.price)} YD</b>
          <button
            className="stitch-button small"
            onClick={() => onOpen(course)}
          >
            {owned ? "继续学习" : "查看详情"}
          </button>
        </div>
      </div>
    </article>
  );
}

export function LandingPage({
  courses,
  assetFor,
  categories,
  selectedCategory,
  onSelectCategory,
  onExplore,
  onOpen,
  onNavigate,
  onConnect,
}) {
  const featured = courses.slice(0, 3);
  const steps = [
    [
      Wallet,
      "连接并签名验证",
      "使用 MetaMask 签署一次性随机消息，证明地址归属并创建登录会话。",
    ],
    [
      ArrowDownUp,
      "兑换 YD 并购买课程",
      "在本地演示池兑换 YD，买课交易按合约规则直接支付给课程讲师。",
    ],
    [
      BookOpen,
      "沉浸研习与章节打卡",
      "在学习空间观看课程视频，平台记录连续播放进度并验证完成情况。",
    ],
    [
      Award,
      "领取 YD 与 NFT 证书",
      "完成课程后由合约发放 5 YD 奖励与 ERC-721 课程结业证书。",
    ],
  ];
  return (
    <div className="stitch-page stitch-landing">
      <section className="stitch-hero">
        <div className="stitch-hero-copy">
          <span className="stitch-overline-pill">
            <GraduationCap size={15} /> 半中心化 Web3 开放学院 · 链上学习存证
          </span>
          <h1>在数字公共学院，把每一次链下研习铸成链上凭证</h1>
          <p>
            课程目录、高清视频与讲义由学院稳定托管；课程购买、YD 学习激励与
            ERC-721 结业证书由智能合约透明记录。连接 MetaMask，开启你的 Web3
            系统化学习之旅。
          </p>
          <div className="stitch-hero-actions">
            <button className="stitch-button primary" onClick={onExplore}>
              探索课程 <ArrowRight size={16} />
            </button>
            <button className="stitch-button outline" onClick={onConnect}>
              <Wallet size={16} /> 连接钱包
            </button>
          </div>
          <div className="stitch-hero-facts">
            <div>
              <b>MetaMask</b>
              <span>签名验证身份</span>
            </div>
            <div>
              <b>YD Token</b>
              <span>购买与完课激励</span>
            </div>
            <div>
              <b>ERC-721</b>
              <span>链上课程证书</span>
            </div>
          </div>
        </div>
        <div className="stitch-hero-visual">
          <img
            src="/assets/stitch-hero-campus.webp"
            alt="漂浮的数字学院建筑模型"
          />
          <div className="stitch-hero-caption">
            <span className="stitch-feature-icon forest">
              <BookOpen size={18} />
            </span>
            <span>
              <b>链上学习存证</b>
              <small>Smart Contract</small>
            </span>
          </div>
          <div className="stitch-hero-caption reward">
            <span className="stitch-feature-icon clay">
              <Award size={18} />
            </span>
            <span>
              <b>完课铸造奖励</b>
              <small>+YD & NFT</small>
            </span>
          </div>
        </div>
      </section>

      <section className="stitch-process">
        <SectionTitle
          kicker="ARCHITECTURE & FLOW"
          title="半中心化学习如何运作"
          description="兼顾流畅的 Web2 视频阅读体验与透明的 Web3 激励闭环：从连接钱包，到领取证书，每一步清晰可查。"
        />
        <div className="stitch-process-grid">
          {steps.map(([Icon, title, description], i) => (
            <article className="stitch-process-card" key={title}>
              <div className="stitch-process-top">
                <span>
                  <Icon size={18} />
                </span>
                <small>STEP {i + 1}</small>
              </div>
              <h3>{title}</h3>
              <p>{description}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="stitch-featured">
        <SectionTitle
          kicker="CURATED CURRICULUM"
          title="精选院系课程"
          description="围绕智能合约、DeFi 与链上应用设计的实战课程。"
          action="浏览全部课程"
          onAction={onExplore}
        />
        <div className="stitch-filter-chips" aria-label="按学科筛选课程">
          {categories.map((category) => (
            <button
              className={selectedCategory === category ? "is-selected" : ""}
              key={category}
              type="button"
              aria-pressed={selectedCategory === category}
              onClick={() => onSelectCategory(category)}
            >
              {category === "全部课程" ? "全部院系" : category}
            </button>
          ))}
        </div>
        <div className="stitch-course-grid featured-grid">
          {featured.map((course) => (
            <CourseCard
              key={course.id}
              course={course}
              image={assetFor(course)}
              onOpen={onOpen}
            />
          ))}
        </div>
      </section>

      <section className="stitch-paths">
        <div className="stitch-path-list">
          <SectionTitle kicker="LEARNING TRACKS" title="推荐学习路径" />
          <button className="stitch-path-card" onClick={onExplore}>
            <span>
              <small>PATH 01 · 合约工程师</small>
              <b>EVM 底层原理 → Solidity 审计 → Foundry 测试</b>
              <i>循序渐进完成课程，奖励与证书记录在链上。</i>
            </span>
            <ArrowRight size={20} />
          </button>
          <button className="stitch-path-card" onClick={onExplore}>
            <span>
              <small>PATH 02 · 协议架构师</small>
              <b>DeFi AMM 工程 → 零知识证明 → DAO 治理设计</b>
              <i>从机制设计到协议实践，建立完整知识框架。</i>
            </span>
            <ArrowRight size={20} />
          </button>
        </div>
        <aside className="stitch-teacher-cta">
          <span>FOR EDUCATORS & BUILDERS</span>
          <h2>成为学院讲师，或验证你的链上学位</h2>
          <p>
            讲师上传课程资料至平台服务端，课程登记与收款地址将写入智能合约；学员完成课程即可铸造公开验证的结业证书。
          </p>
          <div>
            <button
              className="stitch-button clay"
              onClick={() => onNavigate("studio")}
            >
              发布一门课程
            </button>
            <button
              className="stitch-button light-outline"
              onClick={() => onNavigate("account")}
            >
              查看我的证书
            </button>
          </div>
        </aside>
      </section>
    </div>
  );
}

export function CatalogPage({
  courses,
  assetFor,
  onOpen,
  owned,
  categories,
  cat,
  setCat,
  query,
  setQuery,
  level,
  setLevel,
  sort,
  setSort,
}) {
  return (
    <section className="stitch-page stitch-catalog">
      <SectionTitle kicker="COURSE CATALOG" title="课程发现" description="" />
      <p className="stitch-catalog-intro">
        所有课程均支持使用 YD 代币购买，完课后可领取 YD 奖励与 ERC-721
        链上证书。
      </p>
      <div className="stitch-catalog-toolbar">
        <label className="stitch-search-field">
          <span>搜索课程</span>
          <div>
            <Search size={17} />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="搜索 Solidity、ZK、DeFi、DAO 或讲师…"
            />
          </div>
        </label>
        <label className="stitch-select-field">
          <span>难度筛选</span>
          <div>
            <select
              value={level}
              onChange={(event) => setLevel(event.target.value)}
            >
              <option value="全部难度">全部难度</option>
              <option>入门</option>
              <option>进阶</option>
              <option>高级</option>
            </select>
            <ChevronDown size={16} />
          </div>
        </label>
        <label className="stitch-select-field">
          <span>排序方式</span>
          <div>
            <select
              value={sort}
              onChange={(event) => setSort(event.target.value)}
            >
              <option>学院推荐</option>
              <option>价格从低到高</option>
              <option>价格从高到低</option>
              <option>课程名称</option>
            </select>
            <ChevronDown size={16} />
          </div>
        </label>
        <div className="stitch-catalog-categories">
          <b>学科分类：</b>
          {categories.map((item) => (
            <button
              key={item}
              className={cat === item ? "is-selected" : ""}
              onClick={() => setCat(item)}
            >
              {item === "全部课程" ? "全部" : item}
            </button>
          ))}
        </div>
      </div>
      <div className="stitch-result-line">
        <span>
          显示 <b>{courses.length}</b> 门课程
        </span>
        <button
          onClick={() => {
            setCat("全部课程");
            setQuery("");
            setLevel("全部难度");
            setSort("学院推荐");
          }}
        >
          重置筛选条件
        </button>
      </div>
      {courses.length ? (
        <div className="stitch-course-grid catalog-grid">
          {courses.map((course) => (
            <CourseCard
              key={course.id}
              course={course}
              image={assetFor(course)}
              onOpen={onOpen}
              owned={owned(course)}
            />
          ))}
        </div>
      ) : (
        <div className="stitch-empty">
          <Search size={24} />
          <b>没有找到符合条件的课程</b>
          <span>试试其他关键词或分类。</span>
        </div>
      )}
    </section>
  );
}

export function DetailPage({
  course,
  image,
  owned,
  canAfford,
  faucet,
  enroll,
  busy,
  back,
  study,
  onExchange,
}) {
  const outline = Array.isArray(course.sections)
    ? course.sections
    : typeof course.sections === "string"
      ? course.sections.split("\n").filter(Boolean)
      : ["课程介绍与学习目标", "核心知识讲解", "案例练习与总结"];
  return (
    <section className="stitch-page stitch-detail">
      <div className="stitch-breadcrumb">
        <button onClick={back}>课程发现</button>
        <ChevronRight size={14} />
        <span>{course.title}</span>
      </div>
      <div className="stitch-detail-layout">
        <div className="stitch-detail-main">
          <img className="stitch-detail-image" src={image} alt={course.title} />
          <div className="stitch-detail-tags">
            <span className="stitch-chip">{course.category}</span>
            <span>{course.level}</span>
            <span>ERC-721 结业证书</span>
          </div>
          <h1>{course.title}</h1>
          <p className="stitch-detail-description">{course.description}</p>
          <div className="stitch-outcomes">
            <h2>课程目标</h2>
            <div>
              <span>
                <CheckCircle2 size={16} />
                掌握课程中的核心概念与实践方法
              </span>
              <span>
                <CheckCircle2 size={16} />
                理解关键流程与常见风险
              </span>
              <span>
                <CheckCircle2 size={16} />
                完成可验证的学习记录
              </span>
              <span>
                <CheckCircle2 size={16} />
                获得链上结业奖励与课程证书
              </span>
            </div>
          </div>
          <h2 className="stitch-subheading">课程大纲</h2>
          <div className="stitch-syllabus">
            {outline.map((title, index) => (
              <div className="stitch-syllabus-row" key={`${index}-${title}`}>
                <span>{String(index + 1).padStart(2, "0")}</span>
                <b>{title}</b>
                {index === 0 ? <Play size={17} /> : <LockKeyhole size={16} />}
              </div>
            ))}
          </div>
          <div className="stitch-instructor-card">
            <span>{course.instructor?.slice(0, 1) || "师"}</span>
            <div>
              <b>讲师：{course.instructor}</b>
              <small>课程讲师 · 收款地址与课程编号由智能合约记录</small>
            </div>
            <ShieldCheck size={18} />
          </div>
        </div>
        <aside className="stitch-purchase-card">
          <div className="stitch-price-label">
            <span>课程价格</span>
            <span className="stitch-chip">完课返 5 YD</span>
          </div>
          <strong>
            {amount(course.price)} <small>YD</small>
          </strong>
          <div className="stitch-purchase-points">
            <span>
              <LockKeyhole size={15} />
              购买后立即解锁课程访问
            </span>
            <span>
              <Coins size={15} />
              完成课程可领取 5 YD 学习奖励
            </span>
            <span>
              <Award size={15} />
              自动铸造 ERC-721 链上课程证书
            </span>
          </div>
          <div className="stitch-note-box">
            <b>购买前访问说明</b>
            <p>
              视频内容托管于平台服务端。购买前开放课程大纲与讲师导览，链上购买确认后即可访问课程视频。
            </p>
          </div>
          <div className="stitch-transaction-note">
            交易状态：{owned ? "已获得课程访问权限" : "待授权 YD 支付"}
            <small>点击按钮发起 MetaMask 交易确认。</small>
          </div>
          {owned ? (
            <button
              className="stitch-button primary wide"
              onClick={study}
              disabled={!!busy}
            >
              <BookOpen size={16} />
              进入我的课堂
            </button>
          ) : !canAfford && faucet ? (
            <button
              className="stitch-button primary wide"
              onClick={faucet}
              disabled={!!busy}
            >
              <Coins size={16} />
              先领取一次性测试币
            </button>
          ) : (
            <button
              className="stitch-button primary wide"
              onClick={enroll}
              disabled={!!busy}
            >
              {busy === `buy${course.id}` ? (
                <LoaderCircle className="stitch-spin" size={16} />
              ) : (
                <Wallet size={16} />
              )}
              使用 {amount(course.price)} YD 购买课程
            </button>
          )}
          <button className="stitch-text-link center" onClick={onExchange}>
            YD 余额不足？前往 USDC / YD 兑换池 <ArrowRight size={14} />
          </button>
          <small className="stitch-demo-caption">
            本地演示链 · 不涉及现实货币
          </small>
        </aside>
      </div>
    </section>
  );
}

export function LearningPage({
  courses,
  certificates,
  completed,
  wallet,
  assetFor,
  onExplore,
  onEnter,
  onAccount,
  onConnect,
}) {
  const done = new Set((completed || []).map(String));
  return (
    <section className="stitch-page stitch-learning">
      <div className="stitch-learning-header">
        <span className="stitch-kicker">YOUR LEARNING RECORD</span>
        <h1>已购课程与学习进度</h1>
        <p>每一次学习都由平台验证，并与钱包地址及链上课程记录关联。</p>
      </div>
      {wallet && (
        <div className="stitch-learner-strip">
          <span className="stitch-avatar">
            {wallet.slice(2, 4).toUpperCase()}
          </span>
          <div>
            <b>数字学籍已连接</b>
            <small>{shortAddress(wallet)} · Chain ID 31337</small>
          </div>
          <button className="stitch-button outline small" onClick={onAccount}>
            查看个人资料
          </button>
        </div>
      )}
      {courses.length ? (
        <div className="stitch-learning-grid">
          {courses.map((course) => {
            const isDone = done.has(String(course.id));
            return (
              <article className="stitch-learning-card" key={course.id}>
                <img src={assetFor(course)} alt="" />
                <div className="stitch-learning-card-body">
                  <div className="stitch-learning-progress-label">
                    <span className={isDone ? "is-done" : ""}>
                      {isDone ? "已结业" : "待继续"}
                    </span>
                    <small>进度 {isDone ? 100 : 0}%</small>
                  </div>
                  <h2>{course.title}</h2>
                  <div className="stitch-progress-track">
                    <i style={{ width: `${isDone ? 100 : 0}%` }} />
                  </div>
                  <div className="stitch-learning-card-footer">
                    <span>
                      {isDone ? "已领取 +5 YD 奖励" : "课程访问权限已验证"}
                    </span>
                    <button
                      className="stitch-button primary small"
                      onClick={() => onEnter(course)}
                    >
                      {isDone ? "查看课程" : "继续学习"}
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <div className="stitch-empty">
          <BookOpen size={28} />
          <b>{wallet ? "你还没有购买课程" : "连接钱包，开始学习"}</b>
          <span>选一门课程，开启属于你的链上学习旅程。</span>
          <button
            className="stitch-button primary"
            onClick={wallet ? onExplore : onConnect}
          >
            {wallet ? "浏览课程" : "连接 MetaMask"}
            <ArrowRight size={15} />
          </button>
        </div>
      )}
      <div className="stitch-cert-section">
        <div className="stitch-section-title">
          <div>
            <span className="stitch-kicker">
              ON-CHAIN CREDENTIALS · ERC-721
            </span>
            <h2>我的 NFT 课程证书</h2>
          </div>
          <span>证书由智能合约铸造，记录结业课程与链上编号。</span>
        </div>
        {certificates?.length ? (
          <div className="stitch-certificate-grid">
            {certificates.map((id, index) => (
              <article className="stitch-certificate-card" key={id}>
                <img
                  src="/assets/stitch-certificate.webp"
                  alt="课程结业 NFT 证书"
                />
                <div className="stitch-certificate-meta">
                  <span>Token ID #{String(id).padStart(4, "0")}</span>
                  <span>ERC-721</span>
                </div>
                <h3>Web3 大学课程证书</h3>
                <p>持有人：{shortAddress(wallet)}</p>
              </article>
            ))}
          </div>
        ) : (
          <div className="stitch-no-certificate">
            <Award size={20} />
            <span>完成已购课程后，结业证书会显示在这里。</span>
          </div>
        )}
      </div>
    </section>
  );
}

export function LessonPage({
  course,
  me,
  video,
  progress,
  mark,
  back,
  onNotice,
}) {
  const chapters = Array.isArray(course.sections)
    ? course.sections
    : typeof course.sections === "string"
      ? course.sections.split("\n").filter(Boolean)
      : ["课程介绍与学习目标", "核心知识讲解", "案例练习与总结"];
  const completed = me?.completed?.includes(String(course.id));
  return (
    <section className="stitch-page stitch-lesson-page">
      <div className="stitch-lesson-heading">
        <div>
          <span className="stitch-kicker">正在研习 · {course.category}</span>
          <h1>{course.title}</h1>
        </div>
        <span className="stitch-chip">
          <CheckCircle2 size={14} />
          已验证购买权限
        </span>
      </div>
      <div className="stitch-lesson-layout">
        <div className="stitch-lesson-main">
          <div className="stitch-video-stage">
            {course.usesVideo ? (
              <video
                ref={video}
                src={`/api/courses/${course.id}/video`}
                controls
                playsInline
                preload="metadata"
                poster={courseArtwork(course)}
                onTimeUpdate={(event) => mark(event.currentTarget, course)}
                onEnded={(event) => mark(event.currentTarget, course)}
              />
            ) : (
              <div className="stitch-video-empty">
                <Film size={34} />
                <b>本课视频正在准备中</b>
                <span>购买权限已验证，课程讲师上传视频后即可在这里播放。</span>
              </div>
            )}
            <span className="stitch-video-quality">1080P · 平台托管视频流</span>
          </div>
          <div className="stitch-lesson-tabs">
            <button className="is-active">课程资料与代码</button>
            <button>我的学习笔记</button>
          </div>
          <div className="stitch-material-row">
            <FileText size={20} />
            <span>
              <b>课程讲义与补充资料</b>
              <small>平台托管资料 · 与课程内容同步</small>
            </span>
            <button
              className="stitch-button outline small"
              onClick={() => onNotice("讲义资料将在课程讲师上传后开放。")}
            >
              查看资料
            </button>
          </div>
          <div className="stitch-material-row">
            <KeyRound size={20} />
            <span>
              <b>学习进度验证</b>
              <small>连续播放进度由平台记录并校验</small>
            </span>
            <span className="stitch-mono">{progress}%</span>
          </div>
        </div>
        <aside className="stitch-lesson-side">
          <div className="stitch-progress-card">
            <div
              className="stitch-progress-ring"
              style={{ "--progress": `${completed ? 100 : progress}%` }}
            >
              <span>{completed ? 100 : progress}%</span>
            </div>
            <div>
              <h2>学习进度</h2>
              <p>
                {completed
                  ? "课程已完成，证书已铸造。"
                  : `观看进度 ${progress}%，完成课程后可领取结业奖励。`}
              </p>
            </div>
          </div>
          <div className="stitch-chapter-card">
            <h2>章节目录</h2>
            {chapters.map((chapter, index) => (
              <div
                className={`stitch-chapter ${index === 0 ? "is-current" : ""}`}
                key={`${index}-${chapter}`}
              >
                <span>
                  {String(index + 1).padStart(2, "0")}. {chapter}
                </span>
                {index === 0 ? <Play size={15} /> : <LockKeyhole size={15} />}
              </div>
            ))}
          </div>
          <div className="stitch-reward-card">
            <Award size={20} />
            <h2>结业奖励与 NFT 证书</h2>
            <p>
              达到课程完成要求后，平台验证学习记录并由合约发放 5 YD 奖励与
              ERC-721 证书。
            </p>
            {completed && (
              <span className="stitch-reward-complete">
                <CheckCircle2 size={15} />
                结业凭证已领取
              </span>
            )}
          </div>
          <button className="stitch-text-link" onClick={back}>
            <ChevronRight className="stitch-back-chevron" size={15} />
            回到我的学习
          </button>
        </aside>
      </div>
    </section>
  );
}

export function ExchangePage({
  wallet,
  me,
  config,
  amountValue,
  setAmount,
  reverse,
  setReverse,
  busy,
  onSwap,
  onFaucet,
}) {
  const number = Number(amountValue || 0);
  const output = (number * (reverse ? 0.1 : 10)).toFixed(2);
  return (
    <section className="stitch-page stitch-exchange">
      <div className="stitch-demo-warning">
        <CircleHelp size={17} />
        <div>
          <b>本地演示环境说明（Testnet Demo Pool）</b>
          <span>
            本页面使用的是本地与测试网演示环境中的测试 USDC 与 YD
            学分代币，仅用于课程购买与激励流程演示，不代表真实美元资产或可提现的金融服务。
          </span>
        </div>
      </div>
      <div className="stitch-exchange-layout">
        <div className="stitch-exchange-intro">
          <span className="stitch-kicker">CAMPUS LIQUIDITY POOL</span>
          <h1>USDC 与 YD 演示兑换池</h1>
          <p>
            按固定教学比例在测试 USDC 与 YD
            学分代币之间切换，用于体验智能合约购买课程与完课激励流转。
          </p>
          <img
            src="/assets/stitch-exchange-pool.webp"
            alt="演示兑换池的沙漏模型"
          />
          <div className="stitch-pool-stats">
            <div>
              <span>演示池 USDC 储备</span>
              <b>
                {Number(
                  config?.exchangeLiquidityUSDC || 500000,
                ).toLocaleString()}{" "}
                USDC
              </b>
            </div>
            <div>
              <span>演示池 YD 储备</span>
              <b className="clay-text">500,000 YD</b>
            </div>
          </div>
        </div>
        <div className="stitch-swap-card">
          <div className="stitch-swap-title">
            <h2>代币兑换</h2>
            <span>LOCAL TESTNET</span>
          </div>
          <label className="stitch-amount-box">
            <span>{reverse ? "支付（测试代币）" : "支付（测试代币）"}</span>
            <div>
              <input
                type="number"
                min="0.01"
                max="10000"
                step="any"
                value={amountValue}
                onChange={(event) => setAmount(event.target.value)}
              />
              <b className="stitch-token-pill">{reverse ? "YD" : "USDC"}</b>
            </div>
            <small>
              余额：
              {reverse ? `${amount(me?.yd)} YD` : `${amount(me?.usdc, 6)} USDC`}
            </small>
          </label>
          <button
            className="stitch-swap-direction"
            onClick={() => setReverse(!reverse)}
            aria-label="反转兑换方向"
          >
            <ArrowDownUp size={18} />
          </button>
          <label className="stitch-amount-box receive">
            <span>预计获得</span>
            <div>
              <output>{output}</output>
              <b className="stitch-token-pill clay-pill">
                {reverse ? "USDC" : "YD"}
              </b>
            </div>
            <small>
              余额：
              {reverse ? `${amount(me?.usdc, 6)} USDC` : `${amount(me?.yd)} YD`}
            </small>
          </label>
          <div className="stitch-swap-meta">
            <span>参考兑换比例</span>
            <b>1 USDC = 10 YD</b>
            <span>交易状态</span>
            <b>
              {busy === "swap" ? "等待链上确认" : "准备就绪 · 需 MetaMask 确认"}
            </b>
          </div>
          <button
            className="stitch-button primary wide"
            onClick={onSwap}
            disabled={!wallet || !!busy}
          >
            {busy === "swap" ? (
              <LoaderCircle className="stitch-spin" size={17} />
            ) : (
              <ArrowDownUp size={17} />
            )}
            确认兑换
          </button>
          {wallet && Number(me?.usdc || 0) === 0 && (
            <button
              className="stitch-text-link center"
              onClick={onFaucet}
              disabled={!!busy}
            >
              <Coins size={15} />
              领取一次性本地测试币
            </button>
          )}
          <p className="stitch-swap-footnote">
            <ShieldCheck size={14} />
            本地演示资产，无美元价值，不可兑换法币。
          </p>
        </div>
      </div>
    </section>
  );
}

export function PublishPage({ wallet, busy, categories, onSubmit }) {
  const [draft, setDraft] = useState({
    title: "",
    category: "智能合约",
    level: "入门",
    price: "110",
    description: "",
  });
  const [cover, setCover] = useState("");
  const update = (event) =>
    setDraft((old) => ({ ...old, [event.target.name]: event.target.value }));
  return (
    <section className="stitch-page stitch-publish">
      <span className="stitch-kicker">INSTRUCTOR STUDIO</span>
      <h1>发布课程</h1>
      <p className="stitch-publish-intro">
        课程封面、视频与大纲资料将安全保存至平台服务端；课程登记编号、YD
        售价与讲师收款地址会通过 MetaMask 签名写入智能合约。
      </p>
      <div className="stitch-publish-layout">
        <form className="stitch-publish-form" onSubmit={onSubmit}>
          <label>
            课程标题 <i>*</i>
            <input
              required
              name="title"
              maxLength="60"
              placeholder="例如：Foundry 智能合约测试与模糊审计"
              value={draft.title}
              onChange={update}
            />
          </label>
          <div className="stitch-form-row">
            <label>
              学科分类
              <select name="category" value={draft.category} onChange={update}>
                {categories.slice(1).map((item) => (
                  <option key={item}>{item}</option>
                ))}
              </select>
            </label>
            <label>
              课程难度
              <select name="level" value={draft.level} onChange={update}>
                <option>入门</option>
                <option>进阶</option>
                <option>高级</option>
              </select>
            </label>
          </div>
          <div className="stitch-form-row">
            <label>
              课程价格（YD）<i>*</i>
              <input
                name="price"
                type="number"
                min="1"
                max="10000"
                required
                value={draft.price}
                onChange={update}
              />
            </label>
            <label>
              讲师钱包地址
              <input
                className="is-readonly"
                readOnly
                value={wallet || "连接 MetaMask 后显示"}
              />
            </label>
          </div>
          <label>
            课程简介 <i>*</i>
            <textarea
              required
              name="description"
              rows="3"
              maxLength="800"
              placeholder="简要说明课程核心目标与适用人群…"
              value={draft.description}
              onChange={update}
            />
          </label>
          <label>
            课程大纲
            <textarea
              name="sections"
              rows="3"
              placeholder={"01. 环境搭建与测试框架\n02. 不变量与边界条件建模"}
            />
          </label>
          <div className="stitch-upload-row">
            <label className="stitch-upload-box">
              <FileText size={19} />
              <b>封面图片上传（服务端托管）</b>
              <small>支持 JPG / PNG / WebP · 16:9 比例</small>
              <input
                type="file"
                name="thumbnail"
                accept="image/png,image/jpeg,image/webp"
                onChange={(event) =>
                  setCover(
                    event.target.files?.[0]
                      ? URL.createObjectURL(event.target.files[0])
                      : "",
                  )
                }
              />
            </label>
            <label className="stitch-upload-box">
              <Film size={19} />
              <b>课程视频上传（服务端托管）</b>
              <small>支持 MP4 / WebM / MOV / MKV · 最大 250 MB</small>
              <input
                type="file"
                name="video"
                accept="video/mp4,video/webm,video/quicktime,video/x-matroska"
              />
            </label>
          </div>
          <div className="stitch-transaction-note">
            状态：填写完成后点击提交，平台先上传资料，再请求 MetaMask 签名上链。
          </div>
          <button
            className="stitch-button primary wide"
            disabled={!wallet || !!busy}
          >
            {busy === "publish" ? (
              <LoaderCircle className="stitch-spin" size={17} />
            ) : (
              <ArrowUpRight size={17} />
            )}{" "}
            {wallet ? "提交课程并签名上链" : "连接 MetaMask 后发布"}
          </button>
        </form>
        <aside className="stitch-publish-preview">
          <span className="stitch-kicker">LIVE CARD PREVIEW</span>
          <article className="stitch-course-card">
            <div className="stitch-course-image preview-image">
              <img
                src={cover || "/assets/stitch-course-book.webp"}
                alt="课程预览封面"
              />
            </div>
            <div className="stitch-course-body">
              <div className="stitch-course-meta">
                <span className="stitch-chip">{draft.category}</span>
                <span>{draft.level}</span>
              </div>
              <h2>{draft.title || "Foundry 智能合约测试与模糊审计"}</h2>
              <p>
                {draft.description || "填写左侧表单即可实时预览课程卡片效果。"}
              </p>
              <div className="stitch-course-bottom">
                <b>{draft.price || "110"} YD</b>
                <span className="stitch-button small">查看详情</span>
              </div>
            </div>
          </article>
          <div className="stitch-publish-storage">
            <h2>半中心化存储说明</h2>
            <ol>
              <li>
                平台服务端保存课程封面、高清视频与课程资料，保障流畅播放。
              </li>
              <li>智能合约链上记录课程 ID、YD 定价与讲师收款地址。</li>
              <li>学员购买课程后，课款按合约规则直达讲师。</li>
            </ol>
          </div>
        </aside>
      </div>
    </section>
  );
}

export function AccountPage({
  wallet,
  me,
  courses,
  certificates,
  busy,
  onConnect,
  onRefresh,
  onDisconnect,
  onFaucet,
  onEnter,
  onExplore,
}) {
  const completed = new Set((me?.completed || []).map(String));
  return (
    <section className="stitch-page stitch-account">
      {wallet ? (
        <>
          <div className="stitch-identity-banner">
            <span className="stitch-avatar large">
              {wallet.slice(2, 4).toUpperCase()}
            </span>
            <div className="stitch-identity-copy">
              <div>
                <h1>数字学籍档案</h1>
                <span className="stitch-chip">
                  <CheckCircle2 size={13} />
                  已签名验证
                </span>
              </div>
              <p>{wallet} · 本地测试链 31337</p>
            </div>
            <div className="stitch-account-balance">
              <span>YD 余额</span>
              <b>{amount(me?.yd)} YD</b>
            </div>
            <div className="stitch-account-balance">
              <span>测试 USDC 余额</span>
              <b>{amount(me?.usdc, 6)} USDC</b>
            </div>
            <button
              className="stitch-button outline small"
              onClick={onRefresh}
              disabled={!!busy}
            >
              刷新链上信息
            </button>
            <button
              className="stitch-button danger small"
              onClick={onDisconnect}
            >
              退出登录
            </button>
          </div>
          <div className="stitch-account-section">
            <div className="stitch-section-title">
              <div>
                <h2>已购课程与学习进度</h2>
              </div>
              <button className="stitch-text-link" onClick={onExplore}>
                探索更多课程 <ArrowRight size={14} />
              </button>
            </div>
            {courses.length ? (
              <div className="stitch-account-courses">
                {courses.map((course) => {
                  const done = completed.has(String(course.id));
                  return (
                    <article className="stitch-account-course" key={course.id}>
                      <div className="stitch-account-course-top">
                        <span className={done ? "is-done" : ""}>
                          {done ? "已结业" : "学习中"}
                        </span>
                        <small>进度 {done ? 100 : 0}%</small>
                      </div>
                      <h3>{course.title}</h3>
                      <div className="stitch-progress-track">
                        <i
                          className={done ? "is-clay" : ""}
                          style={{ width: `${done ? 100 : 0}%` }}
                        />
                      </div>
                      <div className="stitch-learning-card-footer">
                        <span>
                          {done ? "已领取 +5 YD 奖励" : "等待继续学习"}
                        </span>
                        <button
                          className="stitch-button primary small"
                          onClick={() => onEnter(course)}
                        >
                          {done ? "回顾课程" : "继续学习"}
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            ) : (
              <div className="stitch-empty compact">
                <BookOpen size={22} />
                <b>还没有已购课程</b>
                <button
                  className="stitch-button primary small"
                  onClick={onExplore}
                >
                  浏览课程
                </button>
              </div>
            )}
          </div>
          <div className="stitch-account-section">
            <div className="stitch-section-title">
              <div>
                <span className="stitch-kicker">
                  ON-CHAIN CREDENTIALS · ERC-721
                </span>
                <h2>我的 NFT 课程证书</h2>
              </div>
              <span>每份证书均由智能合约铸造，记录结业课程与链上编号。</span>
            </div>
            {certificates?.length ? (
              <div className="stitch-certificate-grid">
                {certificates.map((id) => (
                  <article className="stitch-certificate-card" key={id}>
                    <img
                      src="/assets/stitch-certificate.webp"
                      alt="Web3 大学 NFT 课程结业证书"
                    />
                    <div className="stitch-certificate-meta">
                      <span>Token ID #{String(id).padStart(4, "0")}</span>
                      <span>ERC-721</span>
                    </div>
                    <h3>Web3 大学课程证书</h3>
                    <p>
                      持有人：{wallet.slice(0, 6)}…{wallet.slice(-4)}
                    </p>
                  </article>
                ))}
              </div>
            ) : (
              <div className="stitch-no-certificate">
                <Award size={20} />
                <span>完成课程后，链上结业证书会显示在这里。</span>
              </div>
            )}
          </div>
          <button
            className="stitch-faucet-button"
            onClick={onFaucet}
            disabled={!!busy}
          >
            <Coins size={17} />
            {busy === "faucet"
              ? "正在领取测试代币…"
              : "领取一次性测试 USDC 与 YD"}
            <small>开发用途 · 每钱包限领一次</small>
          </button>
        </>
      ) : (
        <div className="stitch-empty account-connect">
          <Wallet size={30} />
          <h1>连接你的 MetaMask 钱包</h1>
          <p>签署一条随机消息，验证你的学习身份并查看课程与证书。</p>
          <button className="stitch-button primary" onClick={onConnect}>
            连接并签名 <ArrowRight size={15} />
          </button>
        </div>
      )}
    </section>
  );
}

export function AboutPage({ onExplore, onNavigate }) {
  return (
    <section className="stitch-page stitch-about">
      <span className="stitch-kicker">A SEMI-CENTRALIZED UNIVERSITY</span>
      <h1>
        关键的放在链上。
        <br />
        <em>有用的留在课堂。</em>
      </h1>
      <p>
        课程视频、图片与说明由 Web2 平台服务负责；钱包身份、课程购买、YD
        奖励与结业证书则由用户钱包和智能合约验证。
      </p>
      <div className="stitch-process-grid">
        <article className="stitch-process-card">
          <Wallet />
          <h3>证明你是你</h3>
          <p>MetaMask 对一次性随机消息签名，服务器验证签名后创建登录会话。</p>
        </article>
        <article className="stitch-process-card">
          <Coins />
          <h3>兑换课程代币</h3>
          <p>使用本地模拟 USDC 兑换 YD，在演示链上体验课程支付流程。</p>
        </article>
        <article className="stitch-process-card">
          <BookOpen />
          <h3>买课直达讲师</h3>
          <p>买课合约记录课程编号、学习者与讲师，课程款项直接支付给讲师。</p>
        </article>
        <article className="stitch-process-card">
          <Award />
          <h3>获得链上证书</h3>
          <p>平台审核学习进度后，由合约签发 YD 奖励和 ERC-721 证书。</p>
        </article>
      </div>
      <div className="stitch-hero-actions">
        <button className="stitch-button primary" onClick={onExplore}>
          探索课程 <ArrowRight size={15} />
        </button>
        <button
          className="stitch-button outline"
          onClick={() => onNavigate("studio")}
        >
          发布课程
        </button>
      </div>
    </section>
  );
}
