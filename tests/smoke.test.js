import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createServer } from "node:net";
import { mkdir, mkdtemp, rm, stat, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  Wallet,
  JsonRpcProvider,
  NonceManager,
  Contract,
  parseEther,
  parseUnits,
  toUtf8String,
} from "ethers";
import { chromium } from "playwright";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
async function freePort() {
  const server = createServer();
  await new Promise((resolve, reject) =>
    server.listen(0, "127.0.0.1", resolve).once("error", reject),
  );
  const port = server.address().port;
  await new Promise((resolve) => server.close(resolve));
  return port;
}
async function waitFor(url, child) {
  let recent = "";
  for (let i = 0; i < 220; i++) {
    if (child.exitCode !== null)
      throw Error("Development server exited early. " + recent);
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(1100) });
      if (res.ok) return;
    } catch (e) {
      recent = e.message;
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw Error("Timed out waiting for the local app. " + recent);
}
async function json(url, body, headers = {}) {
  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...headers },
    body: JSON.stringify(body),
  });
  return { response, data: await response.json().catch(() => ({})) };
}
function apiHeaders(address, cookie) {
  return { Cookie: cookie, "X-Wallet-Address": address };
}

test(
  "build, SIWE login, ERC-20 pool, course purchase, private video, and NFT certificate",
  { timeout: 240_000 },
  async (t) => {
    const temp = await mkdtemp(path.join(root, "tmp", "integration-"));
    const port = await freePort(),
      chainPort = await freePort(),
      origin = "http://localhost:" + port;
    const tempData = path.join(temp, "data");
    await mkdir(path.join(tempData, "uploads"), { recursive: true });
    const { lessons } = await import("../server/lessons.js");
    const legacyCourses = lessons.map(
      ([title, category, level, instructor, price, description], index) => ({
        id: index + 1,
        title,
        category,
        level,
        instructor,
        price: parseEther(String(price)).toString(),
        description,
        thumbnail: "/assets/course-" + (index + 1) + ".svg",
        video: index === 0 ? "course-1.mp4" : null,
        published: false,
        createdAt: new Date().toISOString(),
        ...(index === 0
          ? { videoMime: "video/mp4", duration: 441.9, width: 960, height: 624 }
          : {}),
      }),
    );
    await writeFile(
      path.join(tempData, "db.json"),
      JSON.stringify({
        courses: legacyCourses,
        challenges: {},
        sessions: {},
        progress: {},
      }),
    );
    await writeFile(
      path.join(tempData, "uploads", "course-1.mp4"),
      "legacy recording",
    );
    const child = spawn(process.execPath, ["server/main.js", "--dev"], {
      cwd: root,
      windowsHide: true,
      stdio: ["ignore", "pipe", "pipe"],
      env: {
        ...process.env,
        PORT: String(port),
        CHAIN_PORT: String(chainPort),
        PUBLIC_ORIGIN: origin,
        DATA_DIR: tempData,
      },
    });
    let stdout = "",
      stderr = "";
    child.stdout.setEncoding("utf8").on("data", (x) => (stdout += x));
    child.stderr.setEncoding("utf8").on("data", (x) => (stderr += x));
    let browser;
    t.after(async () => {
      if (browser) await browser.close().catch(() => {});
      if (child.exitCode === null) {
        const exited = new Promise((resolve) => child.once("exit", resolve));
        child.kill("SIGINT");
        await Promise.race([
          exited,
          new Promise((resolve) => setTimeout(resolve, 10000)),
        ]);
        if (child.exitCode === null) child.kill("SIGKILL");
      }
      await rm(temp, { recursive: true, force: true }).catch(() => {});
    });
    const base = origin;
    await waitFor(base + "/api/config", child);
    const config = await (await fetch(base + "/api/config")).json();
    assert.equal(config.chainId, 31337);
    assert.equal(Number(config.exchangeRate), 10);
    const initialCourses = await (await fetch(base + "/api/courses")).json();
    assert.equal(initialCourses.length, 6);
    assert.equal(initialCourses[0].usesVideo, false);
    assert.equal((await fetch(base + "/media/course-1.mp4")).status, 404);
    await assert.rejects(stat(path.join(tempData, "uploads", "course-1.mp4")));
    const migrated = JSON.parse(
      await (
        await import("node:fs/promises")
      ).readFile(path.join(tempData, "db.json"), "utf8"),
    );
    assert.equal(migrated.courses[0].video, null);
    assert.equal("duration" in migrated.courses[0], false);
    const cover = await fetch(base + "/assets/course-1.svg");
    assert.equal(cover.status, 200);
    assert.match(cover.headers.get("content-type"), /image\/svg\+xml/);

    const teacher = Wallet.createRandom();
    const student = Wallet.createRandom();
    const outsider = Wallet.createRandom();
    async function login(signer) {
      const { response: challengeResponse, data: challenge } = await json(
        base + "/api/auth/challenge",
        { address: signer.address },
      );
      assert.equal(challengeResponse.status, 200);
      const signature = await signer.signMessage(challenge.message);
      const { response, data } = await json(base + "/api/auth/verify", {
        address: signer.address,
        signature,
      });
      assert.equal(response.status, 200);
      assert.equal(data.address, signer.address.toLowerCase());
      const cookie = response.headers.get("set-cookie")?.split(";")[0];
      assert.match(cookie, /^w3_session=/);
      return cookie;
    }

    const unauthorized = await fetch(base + "/api/courses/1/video");
    assert.equal(unauthorized.status, 401);
    const { data: challenge } = await json(base + "/api/auth/challenge", {
      address: teacher.address,
    });
    const forged = await json(base + "/api/auth/verify", {
      address: teacher.address,
      signature: await outsider.signMessage(challenge.message),
    });
    assert.equal(forged.response.status, 401);
    const teacherSignature = await teacher.signMessage(challenge.message);
    const valid = await json(base + "/api/auth/verify", {
      address: teacher.address,
      signature: teacherSignature,
    });
    assert.equal(valid.response.status, 200);
    assert.equal("token" in valid.data, false);
    const teacherCookie = valid.response.headers
      .get("set-cookie")
      ?.split(";")[0];
    assert.match(teacherCookie, /^w3_session=/);
    const replay = await json(base + "/api/auth/verify", {
      address: teacher.address,
      signature: teacherSignature,
    });
    assert.equal(replay.response.status, 400);
    const teacherHeaders = apiHeaders(teacher.address, teacherCookie);

    const coverJpeg = await (
      await import("node:fs/promises")
    ).readFile(path.join(root, "tests", "fixtures", "course-cover.jpg"));
    const form = new FormData();
    form.append("title", "链上实践课");
    form.append("category", "智能合约");
    form.append("level", "进阶");
    form.append(
      "description",
      "通过实际操作验证半中心化课程的身份、付款与证书流程。",
    );
    form.append("price", "12");
    form.append("sections", "钱包与签名\n链上付款\n课程证书");
    form.append(
      "thumbnail",
      new File([coverJpeg], "cover.jpg", { type: "image/jpeg" }),
    );
    const demoVideo = await (
      await import("node:fs/promises")
    ).readFile(path.join(root, "tests", "fixtures", "progress-demo.mp4"));
    form.append(
      "video",
      new File([demoVideo], "lesson.mp4", { type: "video/mp4" }),
    );
    const publishResponse = await fetch(base + "/api/courses/publish", {
      method: "POST",
      headers: teacherHeaders,
      body: form,
    });
    const published = await publishResponse.json();
    assert.equal(publishResponse.status, 201, JSON.stringify(published));
    assert.equal(published.course.id, "7");
    assert.equal(published.course.instructor, teacher.address.toLowerCase());
    assert.equal(published.course.price, parseEther("12").toString());
    assert.equal(published.course.usesVideo, true);
    assert.ok(
      published.course.duration >= 10 && published.course.duration <= 12,
    );
    const lessonDuration = published.course.duration;
    const uploadedCover = await fetch(base + published.course.thumbnail);
    assert.equal(uploadedCover.status, 200);
    const studentCookie = await login(student);
    const headers = apiHeaders(student.address, studentCookie);
    const deniedBeforeBuy = await fetch(base + "/api/courses/7/video", {
      headers,
    });
    assert.equal(deniedBeforeBuy.status, 403);
    const faucet = await json(base + "/api/faucet", {}, headers);
    assert.equal(faucet.response.status, 200, JSON.stringify(faucet.data));
    const secondFaucet = await json(base + "/api/faucet", {}, headers);
    assert.equal(secondFaucet.response.status, 409);

    const provider = new JsonRpcProvider(config.rpcUrl, 31337, {
      staticNetwork: true,
      pollingInterval: 100,
    });
    const chainStudent = new NonceManager(
      new Wallet(student.privateKey, provider),
    );
    const yd = new Contract(
      config.yd,
      [
        "function balanceOf(address) view returns(uint256)",
        "function approve(address,uint256) returns(bool)",
      ],
      chainStudent,
    );
    const usdc = new Contract(
      config.usdc,
      [
        "function balanceOf(address) view returns(uint256)",
        "function approve(address,uint256) returns(bool)",
      ],
      chainStudent,
    );
    const pool = new Contract(
      config.pool,
      [
        "function swap(bool,uint256)",
        "function yd() view returns(address)",
        "function usdc() view returns(address)",
      ],
      chainStudent,
    );
    const uni = new Contract(
      config.university,
      [
        "function buy(uint256)",
        "function purchased(uint256,address) view returns(bool)",
        "function certificate() view returns(address)",
        "function complete(uint256,address)",
      ],
      chainStudent,
    );
    await (await usdc.approve(config.pool, parseUnits("10", 6))).wait();
    await (await pool.swap(true, parseUnits("10", 6))).wait();
    assert.equal(await usdc.balanceOf(student.address), parseUnits("90", 6));
    assert.equal(await yd.balanceOf(student.address), parseEther("300"));

    await (await yd.approve(config.university, parseEther("12"))).wait();
    await (await uni.buy(7)).wait();
    assert.equal(await uni.purchased(7, student.address), true);
    assert.equal(await yd.balanceOf(teacher.address), parseEther("32"));
    const enrolled = await (await fetch(base + "/api/me", { headers })).json();
    assert.deepEqual(enrolled.enrolled.sort(), ["7"]);
    const unearnedProgress = await json(
      base + "/api/progress/7",
      { duration: lessonDuration, currentTime: 0 },
      headers,
    );
    assert.equal(unearnedProgress.response.status, 200);
    assert.equal(unearnedProgress.data.completed, false);
    const prepayVideo = await fetch(base + "/api/courses/1/video", { headers });
    assert.equal(prepayVideo.status, 404);

    const access = await fetch(base + "/api/courses/7/video", {
      headers: { ...headers, Range: "bytes=0-1023" },
    });
    assert.equal(access.status, 206);
    assert.equal(access.headers.get("content-length"), "1024");
    assert.match(access.headers.get("content-type"), /video\/mp4/);
    assert.match(access.headers.get("content-range"), /^bytes 0-1023\/\d+$/);
    assert.equal((await access.arrayBuffer()).byteLength, 1024);
    const stolen = await fetch(base + "/api/courses/1/video", {
      headers: apiHeaders(outsider.address, studentCookie),
    });
    assert.equal(stolen.status, 401);

    let last;
    for (
      let currentTime = 1;
      currentTime <= Math.floor(lessonDuration);
      currentTime++
    ) {
      if (last) await new Promise((resolve) => setTimeout(resolve, 1150));
      last = await json(
        base + "/api/progress/7",
        { duration: lessonDuration, currentTime },
        headers,
      );
      assert.equal(last.response.status, 200, JSON.stringify(last.data));
    }
    assert.equal(last.data.completed, true);
    assert.ok(last.data.tokenId, JSON.stringify(last.data));
    const certificate = new Contract(
      config.nft,
      [
        "function ownerOf(uint256) view returns(address)",
        "function courseOf(uint256) view returns(uint256)",
      ],
      provider,
    );
    assert.equal(
      (await certificate.ownerOf(last.data.tokenId)).toLowerCase(),
      student.address.toLowerCase(),
    );
    assert.equal(await certificate.courseOf(last.data.tokenId), 7n);
    const beforeDuplicate = await yd.balanceOf(student.address);
    const replayedCompletion = await json(
      base + "/api/progress/7",
      { duration: lessonDuration, currentTime: lessonDuration - 1 },
      headers,
    );
    assert.equal(replayedCompletion.response.status, 200);
    assert.equal(await yd.balanceOf(student.address), beforeDuplicate);
    const finalProfile = await (
      await fetch(base + "/api/me", { headers })
    ).json();
    assert.ok(finalProfile.completed.includes("7"));
    assert.ok(finalProfile.certificates.includes(last.data.tokenId));
    const closed = await json(base + "/api/logout", {}, headers);
    assert.equal(closed.response.status, 200);
    assert.equal((await fetch(base + "/api/me", { headers })).status, 401);
    provider.destroy();

    assert.equal(await fetch(base + "/").then((r) => r.status), 200);
    const chromePath = "C:/Program Files/Google/Chrome/Application/chrome.exe";
    const { existsSync } = await import("node:fs");
    if (existsSync(chromePath)) {
      browser = await chromium.launch({
        headless: true,
        executablePath: chromePath,
        args: ["--no-sandbox"],
      });
      const page = await browser.newPage({
        viewport: { width: 1440, height: 1000 },
        deviceScaleFactor: 1,
      });
      const errors = [];
      page.on("pageerror", (e) => errors.push(e.message));
      await page.exposeFunction("__signMessageForTest", (messageHex) =>
        student.signMessage(toUtf8String(messageHex)),
      );
      await page.addInitScript((address) => {
        let chainId = "0x539";
        const listeners = new Map();
        window.ethereum = {
          isMetaMask: true,
          request: async ({ method, params }) => {
            if (method === "eth_requestAccounts")
              return new Promise((resolve) => {
                window.__releaseAccounts = () => resolve([address]);
              });
            if (method === "eth_accounts") return [address];
            if (method === "eth_chainId") return chainId;
            if (method === "wallet_switchEthereumChain") {
              chainId = params[0].chainId;
              return null;
            }
            if (method === "eth_getCode") return "0x6000";
            if (method === "personal_sign")
              return new Promise((resolve) => {
                window.__releaseSignature = async () =>
                  resolve(await window.__signMessageForTest(params[0]));
              });
            throw Error("Unexpected wallet request " + method);
          },
          on: (event, listener) => {
            const group = listeners.get(event) || new Set();
            group.add(listener);
            listeners.set(event, group);
          },
          removeListener: (event, listener) =>
            listeners.get(event)?.delete(listener),
        };
      }, student.address);
      await page.goto(base, { waitUntil: "networkidle", timeout: 30000 });
      await page.locator(".stitch-header .stitch-wallet").click();
      await page.waitForFunction(() =>
        document
          .querySelector("button.stitch-wallet")
          ?.textContent.includes("等待 MetaMask 连接"),
      );
      await page.evaluate(() => window.__releaseAccounts());
      await page.waitForFunction(() =>
        document
          .querySelector("button.stitch-wallet")
          ?.textContent.includes("等待 MetaMask 签名"),
      );
      await page.waitForFunction(() =>
        document.querySelector(".stitch-toast")?.textContent.includes("不会消耗 Gas"),
      );
      await page.waitForFunction(() => window.__releaseSignature);
      await page.evaluate(() => window.__releaseSignature());
      await page.locator("button.stitch-wallet.is-connected").waitFor();
      await page.waitForFunction(() =>
        document.querySelector(".stitch-toast")?.textContent.includes("身份验证通过"),
      );
      assert.match(
        await page.locator(".stitch-toast").innerText(),
        /身份验证通过/,
      );
      await page
        .locator(".stitch-filter-chips button")
        .filter({ hasText: "DeFi" })
        .click();
      assert.equal(await page.locator(".stitch-course-card").count(), 1);
      await page.locator(".stitch-brand").click();
      await page
        .locator(".stitch-filter-chips button")
        .filter({ hasText: "全部院系" })
        .click();
      assert.equal(await page.locator(".stitch-course-card").count(), 7);
      await page
        .locator(".stitch-nav button")
        .filter({ hasText: "课程发现" })
        .click();
      await page.screenshot({
        path: path.join(root, "tmp", "integration-desktop.png"),
        fullPage: true,
      });
      assert.equal(await page.locator(".stitch-course-card").count(), 7);
      await page.setViewportSize({ width: 390, height: 844 });
      await page.waitForTimeout(320);
      await page.screenshot({
        path: path.join(root, "tmp", "integration-mobile.png"),
        fullPage: true,
      });
      const widths = await page.evaluate(() => ({
        viewport: innerWidth,
        document: document.documentElement.scrollWidth,
        mainX: document.querySelector(".stitch-main").getBoundingClientRect().x,
        navVisible:
          getComputedStyle(document.querySelector(".stitch-nav")).display !==
          "none",
      }));
      assert.ok(widths.document <= widths.viewport, JSON.stringify(widths));
      assert.ok(widths.mainX < 20, JSON.stringify(widths));
      assert.equal(widths.navVisible, false);
      await page.getByRole("button", { name: "菜单" }).click();
      assert.equal(
        await page
          .locator(".stitch-nav")
          .evaluate((el) => el.classList.contains("is-open")),
        true,
      );
      await page.locator(".stitch-nav button").first().click();
      assert.equal(
        await page
          .locator(".stitch-nav")
          .evaluate((el) => el.classList.contains("is-open")),
        false,
      );
      assert.deepEqual(errors, []);
    }
    assert.match(stdout, /test chain http:\/\/127\.0\.0\.1:/);
    assert.equal(stderr, "", stderr);
  },
);
