/* ==========================================================================
   CBD Personal Site — 交互脚本
   ========================================================================== */

/* ---------- Dock 图标 ----------
   六个图标统一成同一套手绘线条：同一个 64 的坐标系、同样 4.5 的笔宽、
   圆头圆角、颜色走 currentColor（激活时随墨色反白）。
   想换某个图标，只改这里对应的一行 SVG 就行。 */
const SVG = (inner) => `<svg viewBox="0 0 64 64" aria-hidden="true" fill="none"
       stroke="currentColor" stroke-width="4.5"
       stroke-linecap="round" stroke-linejoin="round">${inner}</svg>`;

const DOCK_ICONS = {
  /* 首页：小屋 */
  welcome: SVG(`
    <path d="M12.5 30 L32 13 L51.5 30" />
    <path d="M18.5 26.5 V51 H45.5 V26.5" />
    <path d="M27 51 V37.5 H37 V51" />`),

  /* Steam：手柄 */
  steam: SVG(`
    <rect x="9" y="20" width="46" height="25" rx="12.5" />
    <path d="M17 32.5 H25 M21 28.5 V36.5" />
    <circle cx="43" cy="29.5" r="3" fill="currentColor" stroke="none" />
    <circle cx="49" cy="36.5" r="3" fill="currentColor" stroke="none" />`),

  /* Interest：四角星 */
  interest: SVG(`
    <path d="M32 10.5 C34.4 23.6 40.4 29.6 53.5 32 C40.4 34.4 34.4 40.4 32 53.5
             C29.6 40.4 23.6 34.4 10.5 32 C23.6 29.6 29.6 23.6 32 10.5 Z" />`),

  /* Github：分支节点 */
  github: SVG(`
    <circle cx="20" cy="18.5" r="5.5" />
    <circle cx="20" cy="45.5" r="5.5" />
    <circle cx="45" cy="27" r="5.5" />
    <path d="M20 24 V40" />
    <path d="M45 32.5 C45 39.5 41 44 33.5 44 H20" />`),

  /* Blog：摊开的书 */
  blog: SVG(`
    <path d="M32 18.5 C27 13.5 18 13 12 16.5 V47.5 C18 44 27 44.5 32 49.5" />
    <path d="M32 18.5 C37 13.5 46 13 52 16.5 V47.5 C46 44 37 44.5 32 49.5" />
    <path d="M32 18.5 V49.5" />`),

  /* Email：信封 */
  email: SVG(`
    <rect x="10" y="19" width="44" height="26" rx="4" />
    <path d="M11 21.5 L32 36 L53 21.5" />`),
};

/* ---------- Dock 配置 ----------
   想增删导航项，改这里即可。
   key 对应 index.html 里 section 的 data-page 属性。
   label 是鼠标悬停时显示的文字。 */
const DOCK_ITEMS = [
  { key: "welcome",  label: "Welcome",  icon: DOCK_ICONS.welcome },
  { key: "steam",    label: "Steam",    icon: DOCK_ICONS.steam },
  { key: "interest", label: "Interest", icon: DOCK_ICONS.interest },
  { key: "github",   label: "Github",   icon: DOCK_ICONS.github },
  { key: "blog",     label: "Blog",     icon: DOCK_ICONS.blog },
  { key: "email",    label: "Email",    icon: DOCK_ICONS.email },
];

/* ---------- 站点域名（之后买到域名改这里） ---------- */
const SITE_DOMAIN = "cbdder.com";

/* ==========================================================================
   座右铭（3Blue1Brown 风格的数学洞见 / 冷幽默）
   想增删句子，直接在这个数组里改即可。每次刷新随机显示一句。
   ========================================================================== */
const MOTTOS = [
  "计算的目的不在于数字本身，而在于洞察其背后的意义。",
  "据我的经验，如果丢掉矩阵的话，那些涉及矩阵的证明可以缩短一半。",
  "提出正确的问题，比回答它更难。",
  "数学会奖赏那些尊重它对称性的人。",
  "抽象，是泛化的代价。",
  "复杂，并不需要由复杂的规则来产生。",
  "有时候，你熟悉的事物最美丽的一面，只有当你把视野放得足够宽时才能看见。",
  "一个好的问题，答案往往比问题本身更优雅。",
  "你记住了所读的 10%，所听的 20%，所动手做的 70%，以及所教的 90%。",
  "一个概念，你学得最好、最有归属感的，往往是那些带点「重新发现」意味的。",
  "最有吸引力的，是那些你理解了一部分、但又没完全理解的想法——正是那点神秘让它们美丽。",
  "直觉错了不可怕，可怕的是不再追问为什么。",
  "在这个小测验里，我让你们算一个 2×3 矩阵的行列式——让我觉得可笑的是，居然真的有人去算了。",
  "数学帮我意识到，其实我没那么聪明。",
  "无穷大不是一个大数，它是一种「永远到不了」的态度。",
  "三角函数里最难的不是计算，而是背下那句「奇变偶不变，符号看象限」。",
  "数学里最可怕的一句话，不是「你错了」，而是「这不显然吗」。",
  "微积分老师最常说的一句话是：「这一步留给读者自行证明。」",
  "概率论告诉我：即使某件事发生的概率是 99%，那 1% 也足够让你在考试里翻车。",
  "无穷级数收敛，就像你追一个女孩，距离一直在缩短，但你可能永远也追不上。",
  "「显然」是数学论文里最危险的两个字。",
  "线性代数的第一课：你以为你在学矩阵，其实你在学「换个角度看世界」。",
  "数学家的浪漫：我对你的爱，就像 π，无限不循环，但永远恒定。",
  "为什么数学书总是不说话？因为它觉得你应该「自己证一遍」。",
];

function showRandomMotto() {
  const el = document.getElementById("mottoText");
  if (!el) return;
  const next = MOTTOS[Math.floor(Math.random() * MOTTOS.length)];
  el.textContent = next;
  el.classList.remove("swap");
  // 强制重排，重新触发动画
  void el.offsetWidth;
  el.classList.add("swap");
}

/* ==========================================================================
   渲染 Dock
   ========================================================================== */
const dockInner = document.querySelector(".dock-inner");

DOCK_ITEMS.forEach((item) => {
  const btn = document.createElement("button");
  btn.className = "dock-item";
  btn.dataset.key = item.key;
  btn.innerHTML = `
    <span class="dock-icon">${item.icon}</span>
    <span class="dock-label">${item.label}</span>
  `;
  btn.addEventListener("click", () => switchPage(item.key));
  dockInner.appendChild(btn);
});

/* ==========================================================================
   页面切换
   ========================================================================== */
function switchPage(key) {
  // 更新页面
  document.querySelectorAll(".page").forEach((p) => {
    p.classList.toggle("is-active", p.dataset.page === key);
  });
  // 更新 dock 高亮
  document.querySelectorAll(".dock-item").forEach((b) => {
    b.classList.toggle("is-active", b.dataset.key === key);
  });
  // Blog 页首次进入时才去读文章清单
  if (key === "blog" && window.CBDBlog) window.CBDBlog.activate();
  // Steam 页首次进入时才去读 steam/data.json
  if (key === "steam" && window.CBDSteam) window.CBDSteam.activate();
}

/* ==========================================================================
   过渡页 → 主页 的「平滑 / Morph」过渡
   ==========================================================================
   简洁可靠的 FLIP：
   1. 点击瞬间：过渡页的深色背景、标题、原头像全部快速淡出并沉到主页下方，
      彻底避免深色遮罩盖住主页、避免白色 CBD 与主页文字重叠。
   2. 唯一的主角是「主页头像」：设为 fixed，从过渡页头像位置平滑飞到
      它在主页里的自然位置（直接动画 left/top/width/height，零闪烁）。
   3. 动画结束，头像复位 relative，其位置已精确等于自然位置 → 零跳变。
   ========================================================================== */
const intro = document.getElementById("intro");
const main = document.getElementById("main");
const introAvatar = document.getElementById("introAvatar");
const introTitle = document.getElementById("introTitle");
const welcomeAvatar = document.getElementById("welcomeAvatar");
const hlSpan = document.querySelector(".big-hello .hl");

let entered = false;

/* 前快后慢的平滑缓动，接近 PPT「平滑」手感 */
function easeOutQuint(t) {
  return 1 - Math.pow(1 - t, 5);
}

function enterSite() {
  if (entered) return;
  entered = true;

  // ---- First：过渡页头像与标题的起始位置 ----
  const avatarFrom = introAvatar.getBoundingClientRect();
  const titleFrom = introTitle.getBoundingClientRect();

  // ---- 让主页进入可测量状态，拿到目标位置 ----
  main.classList.add("is-active");
  void main.offsetWidth;

  const avatarTo = welcomeAvatar.getBoundingClientRect(); // 主页头像的自然位置
  const titleTo = hlSpan ? hlSpan.getBoundingClientRect() : null;

  // 主页 CBD 文字先隐藏，等标题形变接近到位再淡入（错峰，避免重叠）
  if (hlSpan) hlSpan.style.opacity = "0";

  // ---- 头像 FLIP：把主页头像设为 fixed，摆到过渡页头像的位置 ----
  const w0 = avatarFrom.width;
  const h0 = avatarFrom.height;
  const w1 = avatarTo.width;
  const h1 = avatarTo.height;

  // 透明占位块：撑住头像在主页布局中的空间，避免下方四个图标上移跳动
  const placeholder = document.createElement("div");
  placeholder.style.width = w1 + "px";
  placeholder.style.height = h1 + "px";
  placeholder.style.flexShrink = "0";
  placeholder.style.visibility = "hidden";
  welcomeAvatar.parentNode.insertBefore(placeholder, welcomeAvatar);

  welcomeAvatar.style.position = "fixed";
  welcomeAvatar.style.margin = "0";
  welcomeAvatar.style.zIndex = "101";
  welcomeAvatar.style.left = avatarFrom.left + "px";
  welcomeAvatar.style.top = avatarFrom.top + "px";
  welcomeAvatar.style.width = w0 + "px";
  welcomeAvatar.style.height = h0 + "px";
  welcomeAvatar.style.border = "4px solid rgba(255,255,255,0.85)";
  welcomeAvatar.style.boxShadow = "0 20px 60px rgba(0,0,0,0.45)";

  // ---- 标题 FLIP：过渡页 CBD 标题脱离 intro，移到 body 下，单独形变 ----
  document.body.appendChild(introTitle); // 脱离 intro，避免随 intro 一起淡出
  introTitle.style.position = "fixed";
  introTitle.style.zIndex = "101";
  introTitle.style.left = titleFrom.left + "px";
  introTitle.style.top = titleFrom.top + "px";
  introTitle.style.transform = "translate(0,0) scale(1)";
  introTitle.style.transformOrigin = "left top";
  introTitle.style.margin = "0";
  // 停掉字母浮动动画
  introTitle.querySelectorAll("span").forEach((s) => (s.style.animation = "none"));

  const tDx = titleTo ? titleTo.left - titleFrom.left : 0;
  const tDy = titleTo ? titleTo.top - titleFrom.top : 0;
  const tScale = titleTo ? titleTo.height / titleFrom.height : 1;

  // ---- 过渡页整体（深色背景 + 原头像）快速淡出，露出主页 ----
  intro.style.transition = "opacity 0.3s ease";
  intro.style.opacity = "0";
  intro.style.zIndex = "0";
  intro.style.pointerEvents = "none";

  // ---- FLIP 动画 ----
  const DURATION = 800;
  const startTime = performance.now();

  function frame(now) {
    let t = (now - startTime) / DURATION;
    if (t > 1) t = 1;
    const e = easeOutQuint(t);

    // 头像：直接动画 left/top/width/height，无缩放漂移
    const x = avatarFrom.left + (avatarTo.left - avatarFrom.left) * e;
    const y = avatarFrom.top + (avatarTo.top - avatarFrom.top) * e;
    const w = w0 + (w1 - w0) * e;
    const h = h0 + (h1 - h0) * e;
    welcomeAvatar.style.left = x + "px";
    welcomeAvatar.style.top = y + "px";
    welcomeAvatar.style.width = w + "px";
    welcomeAvatar.style.height = h + "px";

    const bw = 4 * (1 - e);
    welcomeAvatar.style.border = `${bw}px solid rgba(255,255,255,${0.85 * (1 - e)})`;
    const shadowAlpha = 0.45 - (0.45 - 0.14) * e;
    welcomeAvatar.style.boxShadow = `0 ${24 * e + 20 * (1 - e)}px 60px rgba(0,0,0,${shadowAlpha})`;

    // 标题：缩小 + 位移，前 60% 保持可见，60%~90% 淡出
    const tdx = tDx * e;
    const tdy = tDy * e;
    const tsc = 1 + (tScale - 1) * e;
    introTitle.style.transform = `translate(${tdx}px, ${tdy}px) scale(${tsc})`;
    const titleOpacity = t < 0.55 ? 1 : 1 - (t - 0.55) / 0.3;
    introTitle.style.opacity = Math.max(titleOpacity, 0);

    // 主页 CBD 在标题基本淡出后（65% 之后）淡入
    if (hlSpan) {
      const hlOpacity = t < 0.65 ? 0 : (t - 0.65) / 0.3;
      hlSpan.style.opacity = Math.min(hlOpacity, 1);
    }

    if (t < 1) {
      requestAnimationFrame(frame);
    } else {
      finishMorph();
    }
  }

  function finishMorph() {
    // 头像复位为自然状态（位置/尺寸已精确等于目标，零跳变）
    welcomeAvatar.style.position = "";
    welcomeAvatar.style.left = "";
    welcomeAvatar.style.top = "";
    welcomeAvatar.style.width = "";
    welcomeAvatar.style.height = "";
    welcomeAvatar.style.margin = "";
    welcomeAvatar.style.zIndex = "";
    welcomeAvatar.style.border = "";
    welcomeAvatar.style.boxShadow = "";

    // 移除占位块
    if (placeholder.parentNode) placeholder.parentNode.removeChild(placeholder);

    // 标题交棒给主页 CBD，清理标题元素
    if (hlSpan) hlSpan.style.opacity = "1";
    introTitle.style.display = "none";

    // 清理过渡页
    intro.style.display = "none";
  }

  requestAnimationFrame(frame);
}

// 点击过渡页任意位置进入（用户要求点击 CBD 字母，这里整页点击都触发，更友好）
intro.addEventListener("click", enterSite);

// 也支持键盘 Enter / 空格
window.addEventListener("keydown", (e) => {
  if (e.key === "Enter" || e.key === " ") {
    enterSite();
  }
});

/* ==========================================================================
   初始高亮 Welcome
   ========================================================================== */
document.querySelector('.dock-item[data-key="welcome"]').classList.add("is-active");

/* ==========================================================================
   深链接：网址加 ?view=steam / ?view=blog 可直接进到那一页
   （分享某一页给朋友时很有用，也方便截图核对）
   ========================================================================== */
const VIEW_KEYS = DOCK_ITEMS.map((i) => i.key);
window.addEventListener("load", () => {
  let view = "";
  try {
    view = new URLSearchParams(location.search).get("view") || "";
  } catch (e) {}
  if (view && VIEW_KEYS.includes(view)) {
    /* 深链接直接落到页面，不播过渡动画 */
    const introEl = document.getElementById("intro");
    if (introEl) introEl.style.display = "none";
    main.classList.add("is-active");
    switchPage(view);
  }
});

/* ==========================================================================
   座右铭：随机显示 + 手动换一句
   ========================================================================== */
showRandomMotto();
const mottoRefresh = document.getElementById("mottoRefresh");
if (mottoRefresh) {
  mottoRefresh.addEventListener("click", showRandomMotto);
}
