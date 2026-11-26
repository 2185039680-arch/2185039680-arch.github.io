/* ==========================================================================
   CBD Steam 页 — 数据来自 steam/data.json（由 GitHub Actions 每周写一次）
   ========================================================================== */
(function (global) {
  "use strict";

  var DATA_URL = "steam/data.json";

  var state = { data: null, loaded: false, loading: false };
  var shell = null;

  /* 是否是主人本人：带 ?admin=1 / #admin，或本机存过 blog 的 GitHub 令牌 */
  function isOwner() {
    try {
      if (new URLSearchParams(location.search).get("admin")) return true;
      if (/admin/.test(location.hash)) return true;
      if (localStorage.getItem("cbd_blog_github_token")) return true;
    } catch (e) {}
    return false;
  }

  var STATUS = {
    0: ["离线", "off"],
    1: ["在线", "on"],
    2: ["忙碌", "busy"],
    3: ["离开", "away"],
    4: ["打盹", "away"],
    5: ["想交易", "on"],
    6: ["想玩游戏", "on"]
  };

  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  /* 小时数：整数就不带小数点，否则一位小数 */
  function hours(n) {
    n = Number(n) || 0;
    if (n >= 100) return String(Math.round(n));
    return String(Math.round(n * 10) / 10);
  }

  function minutes(n) {
    n = Number(n) || 0;
    if (n < 1) return Math.max(1, Math.round(n * 60)) + " 分钟";
    return hours(n) + " 小时";
  }

  function fmtTime(iso) {
    if (!iso) return "未知";
    var d = new Date(iso);
    if (isNaN(d.getTime())) return esc(iso);
    var p = function (x) {
      return String(x).padStart(2, "0");
    };
    return (
      d.getFullYear() +
      "." +
      p(d.getMonth() + 1) +
      "." +
      p(d.getDate()) +
      " " +
      p(d.getHours()) +
      ":" +
      p(d.getMinutes())
    );
  }

  function icon(url, name) {
    if (url) {
      return (
        '<img class="steam-icon" src="' +
        esc(url) +
        '" alt="' +
        esc(name) +
        '" loading="lazy" onerror="this.style.visibility=\'hidden\'">'
      );
    }
    return '<span class="steam-icon steam-icon--empty"></span>';
  }

  /* ---------------- 正常数据 ---------------- */

  function renderData(d) {
    var p = d.player || {};
    var s = d.stats || {};
    var recent = d.recent || [];
    var top = d.top || [];
    var st = STATUS[p.state] || STATUS[0];
    var activity = p.game
      ? "正在玩 " + esc(p.game)
      : p.state === 0
      ? "此刻不在线"
      : "目前没有在玩";

    var kpis =
      '<div class="steam-kpis">' +
      '<div class="steam-kpi"><b>' + esc(s.games || 0) + "</b><span>游戏</span></div>" +
      '<div class="steam-kpi"><b>' + hours(s.totalHours) + "</b><span>总时长 / 小时</span></div>" +
      '<div class="steam-kpi"><b>' + hours(s.twoWeekHours) + "</b><span>近两周 / 小时</span></div>" +
      "</div>";

    var recentHtml = recent.length
      ? '<div class="steam-recent">' +
        recent
          .map(function (g) {
            return (
              '<div class="steam-recent-item">' +
              icon(g.icon, g.name) +
              '<span class="steam-recent-name">' + esc(g.name) + "</span>" +
              '<span class="steam-recent-hours">' + minutes(g.hours) + "</span>" +
              "</div>"
            );
          })
          .join("") +
        "</div>"
      : '<p class="steam-empty">这两周没怎么开游戏。</p>';

    var maxTop = top.length ? Math.max.apply(null, top.map(function (g) {
      return Number(g.hours) || 0;
    })) : 1;

    var topHtml = top.length
      ? '<div class="steam-rank">' +
        top
          .map(function (g, i) {
            var pct = Math.max(4, Math.round(((Number(g.hours) || 0) / maxTop) * 100));
            return (
              '<div class="steam-rank-row">' +
              '<span class="steam-rank-no">' + (i + 1) + "</span>" +
              icon(g.icon, g.name) +
              '<span class="steam-rank-name">' + esc(g.name) + "</span>" +
              '<span class="steam-rank-bar"><i style="width:' + pct + '%"></i></span>' +
              '<span class="steam-rank-hours">' + hours(g.hours) + " h</span>" +
              "</div>"
            );
          })
          .join("") +
        "</div>"
      : '<p class="steam-empty">还没有可统计的游戏时长。</p>';

    shell.innerHTML =
      '<div class="steam-stack">' +
      '<div class="steam-card steam-hero">' +
      '<div class="steam-avatar-wrap">' +
      (p.avatar
        ? '<img class="steam-avatar" src="' + esc(p.avatar) + '" alt="' + esc(p.name || "Steam") + '">'
        : '<span class="steam-avatar steam-avatar--empty">' + esc((p.name || "S").slice(0, 1)) + "</span>") +
      '<i class="steam-presence steam-presence--' + st[1] + '"></i>' +
      "</div>" +
      '<div class="steam-identity">' +
      '<h2 class="steam-name">' + esc(p.name || "Steam") + "</h2>" +
      '<p class="steam-line"><span class="steam-state steam-state--' + st[1] + '">' + st[0] + "</span>" +
      '<span class="steam-sep">·</span><span>' + activity + "</span></p>" +
      (p.profileUrl
        ? '<a class="steam-open" href="' + esc(p.profileUrl) + '" target="_blank" rel="noopener">在 Steam 上打开 ↗</a>'
        : "") +
      "</div>" +
      kpis +
      "</div>" +

      '<div class="steam-grid">' +
      '<div class="steam-card steam-block">' +
      '<div class="steam-block-head"><h3>最近两周</h3><span>按游玩时长</span></div>' +
      recentHtml +
      "</div>" +
      '<div class="steam-card steam-block">' +
      '<div class="steam-block-head"><h3>玩得最久</h3><span>总时长前 6</span></div>' +
      topHtml +
      "</div>" +
      "</div>" +

      '<div class="steam-foot">更新于 ' + fmtTime(d.updated) +
      " · 每周一自动同步 · 数据来自 Steam Web API</div>" +
      "</div>";
  }

  /* ---------------- 没接通时的说明 ---------------- */

  function renderSetup(owner) {
    if (!owner) {
      shell.innerHTML =
        '<div class="steam-stack">' +
        '<div class="steam-card steam-setup">' +
        "<h2>Steam 还在接通中</h2>" +
        "<p>这一页还没拿到第一份同步数据。等同步跑起来，这里会显示在线状态、最近在玩，还有玩得最久的几款。</p>" +
        "</div></div>";
      return;
    }
    shell.innerHTML =
      '<div class="steam-stack">' +
      '<div class="steam-card steam-setup">' +
      '<h2>Steam 还没接通 <span class="steam-owner-tag">只有你自己看得到这段</span></h2>' +
      "<p>整条链路不需要账号密码：GitHub Actions 每周一用你的 Steam Web API Key 拉一次公开资料，" +
      "写成 <code>steam/data.json</code>，这个页面再读它。</p>" +
      "<ol>" +
      '<li>打开 <a href="https://steamcommunity.com/dev/apikey" target="_blank" rel="noopener">steamcommunity.com/dev/apikey</a> 申请一个 Key（免费，绑定你的账号）</li>' +
      "<li>仓库 Settings → Secrets and variables → Actions 里加两个 secret：" +
      "<code>STEAM_API_KEY</code>、<code>STEAM_ID</code>（你的 SteamID64）</li>" +
      "<li>Actions 里手动跑一次 <b>Steam Sync</b>，生成第一份数据</li>" +
      "</ol>" +
      '<p class="steam-hint">想先在本机试：仓库根目录跑 ' +
      "<code>python tools/steam_sync.py --api-key KEY --steamid ID</code>" +
      "，它会直接写好 <code>steam/data.json</code>。</p>" +
      "</div></div>";
  }

  function renderError(msg) {
    var owner = isOwner();
    shell.innerHTML =
      '<div class="steam-stack">' +
      '<div class="steam-card steam-setup">' +
      "<h2>Steam 数据暂时读不出来</h2>" +
      (owner
        ? "<p>" + esc(msg) + "</p><p>先在本机跑一次同步脚本，或去 Actions 里手动触发 <b>Steam Sync</b>。</p>"
        : "<p>稍后刷新一下就好。</p>") +
      "</div></div>";
  }

  /* ---------------- 加载 ---------------- */

  function load() {
    if (state.loading) return Promise.resolve();
    state.loading = true;
    shell.innerHTML = '<div class="steam-stack"><div class="steam-card steam-setup"><h2>正在读取 Steam 数据…</h2></div></div>';

    return fetch(DATA_URL + "?t=" + Date.now(), { cache: "no-store" })
      .then(function (res) {
        if (!res.ok) throw new Error("HTTP " + res.status);
        return res.json();
      })
      .then(function (data) {
        state.data = data;
        state.loaded = true;
        state.loading = false;
        if (!data || data.configured === false) renderSetup(isOwner());
        else renderData(data);
      })
      .catch(function (err) {
        state.loading = false;
        state.loaded = true;
        renderError(err.message);
      });
  }

  function activate() {
    if (!shell) shell = document.getElementById("steamShell");
    if (!shell) return;
    if (!state.loaded) load();
  }

  global.CBDSteam = { activate: activate, reload: load };

  function init() {
    shell = document.getElementById("steamShell");
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})(window);
