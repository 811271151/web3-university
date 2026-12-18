import "node:crypto";
import fs from "node:fs";
import { createServer as createHttpServer } from "node:http";
import path from "node:path";
import express from "express";
import multer from "multer";
import { randomBytes } from "node:crypto";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import ffprobe from "@ffprobe-installer/ffprobe";
import { verifyMessage, parseEther, parseUnits } from "ethers";
import { startChain } from "./chain.js";
import { lessons } from "./lessons.js";
import { createAssets } from "./assets.js";

const addr = (x) => /^0x[a-f\d]{40}$/i.test(String(x || ""));
const execFileAsync = promisify(execFile);
async function inspectVideo(filename) {
  const { stdout } = await execFileAsync(
    ffprobe.path,
    [
      "-v",
      "error",
      "-show_entries",
      "format=duration:stream=codec_type,width,height",
      "-of",
      "json",
      filename,
    ],
    { timeout: 15000, maxBuffer: 64 * 1024 },
  );
  const info = JSON.parse(stdout),
    duration = Number(info.format?.duration);
  if (
    !info.streams?.some((stream) => stream.codec_type === "video") ||
    !Number.isFinite(duration) ||
    duration < 10 ||
    duration > 48 * 60 * 60
  )
    throw Error("视频文件无效，或时长不在 10 秒到 48 小时范围内。");
  return {
    duration,
    width: info.streams.find((stream) => stream.codec_type === "video")?.width,
    height: info.streams.find((stream) => stream.codec_type === "video")
      ?.height,
  };
}
const rpcPort = Number(process.env.CHAIN_PORT || 8545);
const port = Number(process.env.PORT || 4173);
const origin = process.env.PUBLIC_ORIGIN || "http://localhost:" + port;
const data = path.resolve(process.env.DATA_DIR || "data");
fs.mkdirSync(path.join(data, "uploads"), { recursive: true });
createAssets();
const dbfile = path.join(data, "db.json");
const db = fs.existsSync(dbfile)
  ? JSON.parse(fs.readFileSync(dbfile))
  : {
      courses: lessons.map(
        ([title, category, level, instructor, price, description], i) => ({
          id: i + 1,
          title,
          category,
          level,
          instructor,
          price: parseEther(String(price)).toString(),
          description,
          thumbnail: "/assets/course-" + (i + 1) + ".svg",
          video: null,
          published: false,
          createdAt: new Date().toISOString(),
        }),
      ),
      challenges: {},
      sessions: {},
      progress: {},
    };
// Remove the old bundled demo recording from existing local databases.
const legacyVideo = "course-1.mp4";
for (const course of db.courses) {
  if (course.video !== legacyVideo) continue;
  course.video = null;
  delete course.videoMime;
  delete course.duration;
  delete course.width;
  delete course.height;
}
const legacyUpload = path.join(data, "uploads", legacyVideo);
if (fs.existsSync(legacyUpload)) {
  fs.unlinkSync(legacyUpload);
}
const save = () => {
  const temp = dbfile + ".tmp";
  fs.writeFileSync(temp, JSON.stringify(db, null, 2));
  fs.renameSync(temp, dbfile);
};
const chain = await startChain(data, rpcPort, origin);
save();
const isDev = process.argv.includes("--dev");
const httpServer = createHttpServer();
const vite = isDev
  ? await (
      await import("vite")
    ).createServer({
      configFile: path.resolve("vite.config.js"),
      server: { middlewareMode: true, hmr: { server: httpServer } },
      appType: "custom",
    })
  : null;

function registry() {
  return db.courses.map((c) => ({
    ...c,
    price: c.price?.toString(),
    id: String(c.id),
    purchased: null,
    video: undefined,
    thumbnail: c.thumbnail,
    usesVideo: !!c.video,
  }));
}
function hasSession(req) {
  const auth = String(req.headers.authorization || "");
  const cookieToken = String(req.headers.cookie || "")
    .split(";")
    .map((x) => x.trim())
    .find((x) => x.startsWith("w3_session="))
    ?.slice(11);
  const token = auth.replace(/^Bearer\s+/i, "") || cookieToken;
  const session = db.sessions[token];
  const wallet = String(req.headers["x-wallet-address"] || "").toLowerCase();
  if (
    !session ||
    session.expires < Date.now() ||
    (wallet && session.address !== wallet) ||
    (auth && !wallet)
  )
    return null;
  return session;
}
function requireSession(req, res, next) {
  const s = hasSession(req);
  if (!s) return res.status(401).json({ error: "请先连接并签名登录 MetaMask" });
  req.session = s;
  next();
}
const app = express();
app.disable("x-powered-by");
app.use(express.json({ limit: "2mb" }));
app.use(
  "/assets",
  express.static(path.resolve("public/assets"), {
    maxAge: "1d",
    immutable: true,
  }),
);
app.get("/assets/uploads/:filename", (req, res) => {
  const filename = req.params.filename;
  if (!/^[a-f0-9]{24}\.(?:jpg|png|webp)$/.test(filename))
    return res.sendStatus(404);
  res
    .type(path.extname(filename).slice(1))
    .set("Cache-Control", "public, max-age=31536000, immutable");
  res.sendFile(filename, { root: path.join(data, "uploads") }, (err) => {
    if (err && !res.headersSent) res.sendStatus(404);
  });
});
if (!isDev) app.use(express.static(path.resolve("dist"), { index: false }));
app.use("/media", (_q, r) => r.sendStatus(404));

app.get("/api/config", (_q, r) =>
  r.json({
    chainId: 31337,
    rpcUrl: chain.rpc,
    usdc: chain.usdc.target,
    yd: chain.yd.target,
    pool: chain.pool.target,
    university: chain.university.target,
    nft: chain.nft.target,
    accounts: chain.accounts,
    exchangeRate: 10,
    exchangeLiquidityUSDC: "500000",
    isDemo: true,
  }),
);
app.get("/api/courses", async (q, r) => {
  const items = registry(),
    session = hasSession(q);
  if (session)
    await Promise.all(
      items.map(async (c) => {
        c.purchased = await chain.university.purchased(c.id, session.address);
      }),
    );
  r.json(items);
});
app.get("/api/courses/:id", (q, r) => {
  const c = db.courses.find((x) => x.id === Number(q.params.id));
  if (!c) return r.status(404).json({ error: "课程不存在" });
  const info = registry().find((x) => x.id === String(c.id));
  r.json({
    ...info,
    lessons: c.sections || [
      "课程介绍与学习目标",
      "核心知识讲解",
      "案例练习与总结",
    ],
    videoAvailable: !!info.usesVideo,
  });
});
app.post("/api/auth/challenge", (q, r) => {
  if (!addr(q.body?.address))
    return r.status(400).json({ error: "钱包地址格式无效" });
  const address = q.body.address.toLowerCase();
  const nonce = randomBytes(24).toString("hex");
  const message = [
    origin + " 请求验证你的钱包所有权",
    "操作：签名登录 Web3 大学",
    "钱包：" + address,
    "随机数：" + nonce,
    "有效期：5 分钟",
  ].join("\n");
  db.challenges[address] = { nonce, message, expires: Date.now() + 5 * 60_000 };
  save();
  r.json({ message });
});
app.post("/api/auth/verify", (q, r) => {
  const { address, signature } = q.body || {},
    challenge = db.challenges[String(address || "").toLowerCase()];
  if (!addr(address) || !challenge || challenge.expires < Date.now())
    return r.status(400).json({ error: "登录请求已过期，请重新签名" });
  try {
    if (
      verifyMessage(challenge.message, signature).toLowerCase() !==
      address.toLowerCase()
    )
      return r.status(401).json({ error: "钱包签名无效" });
  } catch {
    return r.status(401).json({ error: "钱包签名无效" });
  }
  delete db.challenges[address.toLowerCase()];
  const token = randomBytes(32).toString("base64url");
  const session = {
    address: address.toLowerCase(),
    expires: Date.now() + 7 * 24 * 60 * 60_000,
  };
  db.sessions[token] = session;
  save();
  const secure = q.headers["x-forwarded-proto"] === "https" || q.secure;
  r.cookie("w3_session", token, {
    httpOnly: true,
    sameSite: "strict",
    secure,
    path: "/",
    maxAge: 7 * 24 * 60 * 60 * 1000,
  });
  r.json({ expires: session.expires, address: session.address });
});
app.post("/api/logout", requireSession, (req, r) => {
  const token = String(req.headers.authorization || "").replace(
    /^Bearer\s+/i,
    "",
  );
  const cookieToken = String(req.headers.cookie || "")
    .split(";")
    .map((x) => x.trim())
    .find((x) => x.startsWith("w3_session="))
    ?.slice(11);
  delete db.sessions[token || cookieToken];
  save();
  const secure = req.headers["x-forwarded-proto"] === "https" || req.secure;
  r.clearCookie("w3_session", {
    httpOnly: true,
    sameSite: "strict",
    secure,
    path: "/",
  });
  r.json({ ok: true });
});
app.get("/api/me", requireSession, async (req, r) => {
  const [yd, usdc, nftIds] = await Promise.all([
    chain.yd.balanceOf(req.session.address),
    chain.usdc.balanceOf(req.session.address),
    chain.nft
      .queryFilter(
        chain.nft.filters.Transfer(null, req.session.address),
        0,
        "latest",
      )
      .then((es) => es.map((e) => e.args.tokenId.toString())),
  ]);
  const watched = Object.entries(db.progress)
    .filter(([k, p]) => k.endsWith(":" + req.session.address) && p.verified)
    .map(([k]) => k.split(":")[0]);
  const enrolled = [];
  for (const c of db.courses)
    if (await chain.university.purchased(c.id, req.session.address))
      enrolled.push(String(c.id));
  const owned = [];
  for (const id of nftIds)
    if (
      await chain.nft
        .ownerOf(id)
        .then((x) => x.toLowerCase() === req.session.address)
        .catch(() => false)
    )
      owned.push(id);
  r.json({
    address: req.session.address,
    yd: yd.toString(),
    usdc: usdc.toString(),
    enrolled,
    completed: [...new Set(watched)],
    certificates: owned,
  });
});
const faucetBusy = new Set();
app.post("/api/faucet", requireSession, async (req, r) => {
  const address = req.session.address;
  if (faucetBusy.has(address))
    return r.status(409).json({ error: "正在处理测试代币领取，请稍候。" });
  faucetBusy.add(address);
  try {
    if (await chain.usdc.claimed(address))
      return r.status(409).json({ error: "每个钱包只能领取一次演示测试币" });
    // Fund locally controlled demo wallets so MetaMask can pay on-chain transaction gas.
    await (
      await chain.admin.sendTransaction({
        to: address,
        value: parseEther("0.25"),
      })
    ).wait();
    await (await chain.usdc.faucet(address)).wait();
    await (await chain.yd.transfer(address, parseEther("200"))).wait();
    r.json({
      ok: true,
      usdc: (await chain.usdc.balanceOf(address)).toString(),
      yd: (await chain.yd.balanceOf(address)).toString(),
    });
  } catch (e) {
    r.status(409).json({
      error: e.shortMessage || "每个钱包只能领取一次演示测试币",
    });
  } finally {
    faucetBusy.delete(address);
  }
});
const upload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, path.join(data, "uploads")),
    filename: (_req, file, cb) =>
      cb(
        null,
        randomBytes(12).toString("hex") +
          ({
            "image/jpeg": ".jpg",
            "image/png": ".png",
            "image/webp": ".webp",
            "video/mp4": ".mp4",
            "video/webm": ".webm",
            "video/quicktime": ".mov",
            "video/x-matroska": ".mkv",
          }[file.mimetype] || ".bin"),
      ),
  }),
  limits: { fileSize: 250 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const valid =
      file.fieldname === "thumbnail"
        ? /^image\/(jpeg|png|webp)$/.test(file.mimetype)
        : file.fieldname === "video"
          ? /^video\/(mp4|webm|quicktime|x-matroska)$/.test(file.mimetype)
          : false;
    cb(
      valid
        ? null
        : Error(
            file.fieldname === "thumbnail"
              ? "封面仅支持 JPEG、PNG 或 WebP 图片"
              : "视频仅支持 MP4、WebM、MOV 或 MKV",
          ),
      valid,
    );
  },
});
app.post("/api/courses/publish", requireSession, (req, res) => {
  upload.fields([
    { name: "thumbnail", maxCount: 1 },
    { name: "video", maxCount: 1 },
  ])(req, res, async (err) => {
    if (err)
      return res.status(400).json({
        error:
          err.code === "LIMIT_FILE_SIZE" ? "单文件最大 250 MB" : err.message,
      });
    let filesStored = false;
    try {
      const { title, category, level, description, price, sections } = req.body;
      const coursePrice = Number(price);
      const c = {
        title,
        category,
        level,
        description,
        price: coursePrice,
        sections: String(sections || "")
          .split("\n")
          .map((s) => s.trim())
          .filter(Boolean),
      };
      if (
        !c.title ||
        c.title.length > 60 ||
        !c.category ||
        !Number.isFinite(coursePrice) ||
        coursePrice < 1 ||
        coursePrice > 10000 ||
        !c.description ||
        c.description.length > 800
      )
        throw Error("请填写课程标题、分类、描述以及 1–10,000 之间的价格");
      const video = req.files?.video?.[0];
      const image = req.files?.thumbnail?.[0];
      if (image && image.size > 12 * 1024 * 1024) {
        await fs.promises.rm(image.path, { force: true });
        throw Error("封面文件不能超过 12 MB");
      }
      const id = Math.max(0, ...db.courses.map((x) => x.id)) + 1;
      c.id = id;
      c.instructor = req.session.address;
      c.published = true;
      c.createdAt = new Date().toISOString();
      c.thumbnail = image
        ? "/assets/uploads/" + image.filename
        : "/assets/course-" + (((id - 1) % 6) + 1) + ".svg";
      c.video = video ? video.filename : null;
      c.videoMime = video?.mimetype || null;
      if (video) Object.assign(c, await inspectVideo(video.path));
      const tx = await chain.university.publish(
        id,
        req.session.address,
        parseEther(String(coursePrice)),
      );
      c.publishTx = tx.hash;
      await tx.wait();
      c.price = parseEther(String(coursePrice)).toString();
      db.courses.unshift(c);
      save();
      filesStored = true;
      res.status(201).json({
        course: {
          ...c,
          id: String(c.id),
          video: undefined,
          usesVideo: !!c.video,
          videoAvailable: !!c.video,
        },
      });
    } catch (e) {
      if (!filesStored)
        await Promise.all(
          Object.values(req.files || {})
            .flat()
            .map((f) =>
              fs.promises.rm(f.path, { force: true }).catch(() => {}),
            ),
        );
      res.status(400).json({
        error: e.shortMessage || e.reason || e.message || "课程发布失败",
      });
    }
  });
});
app.post("/api/progress/:id", requireSession, async (req, r) => {
  try {
    const id = Number(req.params.id),
      c = db.courses.find((x) => x.id === id);
    if (!c) return r.status(404).json({ error: "课程不存在" });
    if (!(await chain.university.purchased(id, req.session.address)))
      return r.status(403).json({ error: "请先购买课程，再记录学习进度。" });
    const duration = Number(req.body?.duration),
      current = Number(req.body?.currentTime);
    if (
      !Number.isFinite(duration) ||
      duration < 10 ||
      !Number.isFinite(current) ||
      current < 0
    )
      return r.status(400).json({ error: "课程视频尚未开始播放" });
    const key = id + ":" + req.session.address;
    if (!c.video || !Number.isFinite(c.duration))
      return r.status(404).json({ error: "本课程尚未上传可播放视频" });
    if (current > c.duration + 1)
      return r.status(400).json({ error: "学习进度超出课程视频时长" });
    if (Math.abs(c.duration - duration) > Math.max(2, c.duration * 0.02))
      return r.status(400).json({ error: "学习时长与服务器视频不一致" });
    const old = db.progress[key],
      now = Date.now();
    const elapsed = old
      ? Math.max(0, Math.min(30, (now - old.updated) / 1000))
      : 1;
    const p = old || { covered: 0, last: 0, verified: false };
    const step = Math.min(elapsed, Math.max(0, current - p.last));
    p.covered = Math.min(duration, p.covered + step);
    p.last = Math.max(p.last, current);
    p.updated = now;
    p.duration = duration;
    db.progress[key] = p;
    if (p.verified) {
      save();
      return r.json({
        completed: true,
        tokenId: p.tokenId,
        tx: p.tx,
        percent: 100,
      });
    }
    if (p.covered < duration * 0.8) {
      save();
      return r.json({
        completed: false,
        percent: Math.floor((p.covered / duration) * 100),
      });
    }
    const tx = await chain.university.complete(id, req.session.address);
    const receipt = await tx.wait();
    const ev = receipt.logs
      .map((log) => {
        try {
          return chain.university.interface.parseLog(log);
        } catch {
          return null;
        }
      })
      .find((x) => x?.name === "Completed");
    if (!ev) return r.status(500).json({ error: "证书签发交易未能确认" });
    p.verified = true;
    p.tx = tx.hash;
    p.tokenId = ev.args.tokenId.toString();
    save();
    r.json({ completed: true, tokenId: p.tokenId, tx: p.tx });
  } catch (e) {
    r.status(400).json({
      error: e.shortMessage || e.reason || e.message || "学习进度更新失败",
    });
  }
});
app.get("/api/courses/:id/video", requireSession, async (q, r) => {
  const c = db.courses.find((x) => x.id === Number(q.params.id));
  if (!c) return r.status(404).json({ error: "课程不存在" });
  if (!c.video) return r.status(404).json({ error: "该课程暂未上传视频" });
  if (!(await chain.university.purchased(c.id, q.session.address)))
    return r.status(403).json({ error: "购买课程后即可观看" });
  const target = path.resolve(data, "uploads", path.basename(c.video));
  const stat = await fs.promises.stat(target).catch(() => null);
  if (!stat) return r.status(404).json({ error: "课程视频暂时不可用" });
  const range = q.headers.range;
  if (range) {
    const m = /^bytes=(\d*)-(\d*)$/.exec(range);
    if (!m) return r.status(416).end();
    const start = m[1] ? Number(m[1]) : 0,
      end = Math.min(m[2] ? Number(m[2]) : stat.size - 1, stat.size - 1);
    if (start > end || start >= stat.size) return r.status(416).end();
    r.status(206).set({
      "Accept-Ranges": "bytes",
      "Content-Range": `bytes ${start}-${end}/${stat.size}`,
      "Content-Length": end - start + 1,
      "Content-Type": c.videoMime || "video/mp4",
      "Cache-Control": "private, no-store",
    });
    return fs.createReadStream(target, { start, end }).pipe(r);
  }
  r.set({
    "Accept-Ranges": "bytes",
    "Content-Type": c.videoMime || "video/mp4",
    "Content-Length": stat.size,
    "Cache-Control": "private, no-store",
  });
  fs.createReadStream(target).pipe(r);
});
app.use("/api", (_q, r) => r.status(404).json({ error: "接口不存在" }));
if (vite) app.use(vite.middlewares);
app.get("*catchall", async (req, res, next) => {
  if (vite) {
    try {
      const html = await vite.transformIndexHtml(
        req.originalUrl,
        fs.readFileSync(path.resolve("web/index.html"), "utf8"),
      );
      return res.status(200).type("html").send(html);
    } catch (e) {
      return next(e);
    }
  }
  res.sendFile(path.resolve("dist/index.html"), (err) => {
    if (err && !res.headersSent) res.status(503).send("请先运行 npm run build");
  });
});
httpServer.on("request", app);
const server = httpServer.listen(port, process.env.HOST || "127.0.0.1", () =>
  console.log(
    "Web3 University http://localhost:" + port + " | test chain " + chain.rpc,
  ),
);
const stop = async () => {
  server.close();
  await chain.close();
  if (vite) await vite.close();
  process.exit(0);
};
process.once("SIGINT", stop);
process.once("SIGTERM", stop);
