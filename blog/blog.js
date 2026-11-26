/* ==========================================================================
   CBD Blog — 页面逻辑
   左：折线时间轴（每篇文章一个节点，线把它们连起来）
   右：文章阅读区 + 预留评论区
   ========================================================================== */
(function (global) {
  "use strict";

  var C = global.CBD_BLOG_CONFIG || {};

  var state = {
    posts: [],
    loaded: false,
    loading: false,
    activeId: null,
    activeIndex: -1
  };

  var els = {};

  /* 时间轴排版参数（单位 px） */
  var STEP = 64;        // 相邻两个节点之间的垂直距离
  var PAD_TOP = 30;     // 首个节点的起始高度
  var ZIG = [26, 116];  // 折线左右两个 x 位置，交替排列形成「折线」
  var LABEL_X = 158;    // 标题文字的左边距（永远在线的右侧）
  var YEAR_GAP = 26;    // 跨年时额外留白

  function esc(str) {
    return String(str == null ? "" : str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function $(sel) {
    return document.querySelector(sel);
  }

  /* ---------------- 数据 ---------------- */

  function normalize(posts) {
    return (posts || [])
      .filter(function (p) {
        return p && p.id && p.file;
      })
      .map(function (p) {
        var tags = p.tags;
        if (typeof tags === "string") tags = tags.split(/[,，\s]+/).filter(Boolean);
        return {
          id: p.id,
          title: p.title || "无标题",
          date: p.date || "",
          tags: tags || [],
          summary: p.summary || "",
          file: p.file
        };
      })
      .sort(function (a, b) {
        if (a.date === b.date) return a.title.localeCompare(b.title);
        return a.date < b.date ? 1 : -1;
      });
  }

  function loadManifest() {
    if (state.loading) return Promise.resolve(state.posts);
    state.loading = true;
    return fetch((C.manifest || "blog/posts.json") + "?t=" + Date.now(), {
      cache: "no-store"
    })
      .then(function (res) {
        if (!res.ok) throw new Error("HTTP " + res.status);
        return res.json();
      })
      .then(function (data) {
        state.posts = normalize(data && data.posts);
        state.loaded = true;
        state.loading = false;
        renderTimeline();
        updateCount();
        return state.posts;
      })
      .catch(function (err) {
        state.loading = false;
        state.loaded = true;
        renderTimelineError(err);
        throw err;
      });
  }

  function updateCount() {
    if (els.count) {
      els.count.textContent = state.posts.length
        ? state.posts.length + " 篇"
        : "暂无文章";
    }
  }

  /* ---------------- 折线时间轴 ---------------- */

  function renderTimelineError(err) {
    if (!els.timeline) return;
    els.timeline.style.height = "auto";
    els.timeline.innerHTML =
      '<div class="tl-empty">文章清单读取失败' +
      '<span>' +
      esc(err && err.message ? err.message : "未知错误") +
      "</span></div>";
  }

  function renderTimeline() {
    var wrap = els.timeline;
    if (!wrap) return;

    if (!state.posts.length) {
      wrap.style.height = "auto";
      wrap.innerHTML =
        '<div class="tl-empty">时间轴上还没有文章' +
        "<span>写好第一篇，它会出现在这条折线上</span></div>";
      return;
    }

    /* 窄屏（≤980px）时间轴在上方、高度有限，节点排得紧一些 */
    var narrow = window.innerWidth <= 980;
    var step = narrow ? 52 : STEP;
    var padTop = narrow ? 26 : PAD_TOP;
    var zig = narrow ? [18, 86] : ZIG;
    var labelX = narrow ? 120 : LABEL_X;
    var yearGap = narrow ? 20 : YEAR_GAP;
    var yearsH = narrow ? 18 : 24;

    var width = wrap.clientWidth || 360;
    var labelWidth = Math.max(120, width - labelX - 16);
    var pts = [];
    var blocks = [];
    var y = padTop;
    var lastYear = null;

    state.posts.forEach(function (p, idx) {
      var year = (p.date || "").slice(0, 4);

      if (year && year !== lastYear) {
        if (lastYear !== null) y += yearGap;
        blocks.push(
          '<div class="tl-year" style="top:' + (y - yearsH) + 'px"><span>' + esc(year) + "</span></div>"
        );
        lastYear = year;
      }

      var x = zig[idx % 2];
      pts.push([x + 7, y + 13]);

      var mmdd = (p.date || "").slice(5).replace("-", ".");
      blocks.push(
        '<div class="tl-node' +
          (p.id === state.activeId ? " is-active" : "") +
          '" data-id="' +
          esc(p.id) +
          '" tabindex="0" role="button" style="top:' +
          y +
          "px;height:" +
          (step - 6) +
          'px">' +
          '<span class="tl-dot" style="left:' +
          x +
          'px"></span>' +
          '<span class="tl-copy" style="left:' +
          labelX +
          "px;width:" +
          labelWidth +
          'px">' +
          '<span class="tl-date">' +
          esc(mmdd) +
          "</span>" +
          '<span class="tl-name">' +
          esc(p.title) +
          "</span>" +
          "</span>" +
          "</div>"
      );

      y += step;
    });

    var height = y + 16;
    /* 文章少的时候把折线区域撑到容器高度，让折线有"会一直往下延伸"的样子 */
    var availH = els.tlScroll ? els.tlScroll.clientHeight : 0;
    if (availH > height + 40) height = availH - 6;

    var d = "";
    pts.forEach(function (pt, i) {
      d += (i ? " L " : "M ") + pt[0] + " " + pt[1];
    });

    /* 末尾一段渐隐的竖线，表示这条折线还没走完 */
    var tailD = "";
    var tailGrad = "";
    if (pts.length && height > pts[pts.length - 1][1] + 28) {
      var lx = pts[pts.length - 1][0];
      var ty1 = pts[pts.length - 1][1] + 8;
      var ty2 = height - 10;
      tailD = "M " + lx + " " + ty1 + " L " + lx + " " + ty2;
      tailGrad =
        '<defs><linearGradient id="tlFade" gradientUnits="userSpaceOnUse" x1="0" y1="' +
        ty1 +
        '" x2="0" y2="' +
        ty2 +
        '">' +
        '<stop offset="0" stop-color="rgba(28,28,30,0.26)"/>' +
        '<stop offset="0.55" stop-color="rgba(28,28,30,0.12)"/>' +
        '<stop offset="1" stop-color="rgba(28,28,30,0)"/>' +
        "</linearGradient></defs>";
    }

    var activeIdx = state.posts.findIndex(function (p) {
      return p.id === state.activeId;
    });
    var activeD = "";
    if (activeIdx > 0) {
      activeD = pts
        .slice(0, activeIdx + 1)
        .map(function (pt, i) {
          return (i ? "L " : "M ") + pt[0] + " " + pt[1];
        })
        .join(" ");
    }

    wrap.style.height = height + "px";
    wrap.innerHTML =
      '<svg class="tl-svg" width="' +
      width +
      '" height="' +
      height +
      '" viewBox="0 0 ' +
      width +
      " " +
      height +
      '" aria-hidden="true">' +
      tailGrad +
      '<path class="tl-path" d="' +
      d +
      '"/>' +
      (tailD ? '<path class="tl-tail" d="' + tailD + '" stroke="url(#tlFade)"/>' : "") +
      (activeD ? '<path class="tl-path-active" d="' + activeD + '"/>' : "") +
      "</svg>" +
      blocks.join("");
  }

  /* ---------------- 阅读区 ---------------- */

  function readTime(chars) {
    var minutes = Math.max(1, Math.round(chars / 400));
    return minutes + " 分钟";
  }

  function articleTemplate(post, bodyHtml) {
    var chars = bodyHtml.replace(/<[^>]+>/g, "").length;
    var tags = (post.tags || [])
      .map(function (t) {
        return '<span class="tag">' + esc(t) + "</span>";
      })
      .join("");

    return (
      '<header class="article-head">' +
      '<div class="article-meta">' +
      "<span>" +
      esc((post.date || "").replace(/-/g, ".") || "未标日期") +
      "</span>" +
      '<i class="meta-dot"></i>' +
      "<span>约 " +
      readTime(chars) +
      "</span>" +
      (tags ? '<span class="article-tags">' + tags + "</span>" : "") +
      "</div>" +
      '<h1 class="article-title">' +
      esc(post.title) +
      "</h1>" +
      (post.summary ? '<p class="article-summary">' + esc(post.summary) + "</p>" : "") +
      "</header>" +
      '<div class="article-body md-body">' +
      bodyHtml +
      "</div>" +
      '<footer class="article-foot">' +
      '<button class="article-nav" data-dir="prev">← 更新的文章</button>' +
      '<button class="article-nav" data-dir="next">更早的文章 →</button>' +
      "</footer>"
    );
  }

  function openPost(id, silent) {
    var post = state.posts.find(function (p) {
      return p.id === id;
    });
    if (!post) return;

    state.activeId = id;
    renderTimeline();

    var reader = els.reader;
    reader.classList.add("is-loading");

    return fetch(post.file + "?t=" + Date.now(), { cache: "no-store" })
      .then(function (res) {
        if (!res.ok) throw new Error("文章读取失败 HTTP " + res.status);
        return res.text();
      })
      .then(function (md) {
        els.article.innerHTML = articleTemplate(post, global.CBDMarkdown.render(md));
        reader.classList.remove("is-loading");
        reader.scrollTop = 0;
        bindArticleNav();
        renderComments(post);

        var node = els.timeline.querySelector('.tl-node[data-id="' + cssEscape(id) + '"]');
        if (node) node.scrollIntoView({ block: "nearest", behavior: "smooth" });

        if (!silent) {
          try {
            var url = new URL(location.href);
            url.searchParams.set("p", id);
            history.replaceState(null, "", url.toString().split(location.origin)[1]);
          } catch (e) {}
        }
      })
      .catch(function (err) {
        reader.classList.remove("is-loading");
        els.article.innerHTML =
          '<div class="blog-placeholder"><h2>这篇打不开</h2><p>' +
          esc(err.message) +
          "</p></div>";
      });
  }

  function cssEscape(value) {
    return String(value).replace(/["\\]/g, "\\$&");
  }

  function bindArticleNav() {
    var buttons = els.article.querySelectorAll(".article-nav");
    buttons.forEach(function (btn) {
      var dir = btn.dataset.dir;
      var idx = state.posts.findIndex(function (p) {
        return p.id === state.activeId;
      });
      var target = dir === "prev" ? state.posts[idx - 1] : state.posts[idx + 1];
      if (!target) {
        btn.disabled = true;
        return;
      }
      btn.addEventListener("click", function () {
        openPost(target.id);
      });
    });
  }

  /* ---------------- 评论区 ---------------- */

  function renderComments(post) {
    var holder = els.commentsBody;
    if (!holder) return;
    els.comments.hidden = false;
    holder.innerHTML = "";

    var g = C.giscus || {};

    if (!g.repoId || !g.categoryId) {
      holder.innerHTML =
        '<div class="cmt-setup">' +
        "<strong>评论区已预留，还没接通</strong>" +
        "<span>在 <code>blog/config.js</code> 里填入 giscus 的 <code>repoId</code> 与 <code>categoryId</code>，" +
        "这里就会自动变成可评论的讨论区。</span>" +
        '<a href="https://giscus.app" target="_blank" rel="noopener">去 giscus 获取配置 →</a>' +
        "</div>";
      return;
    }

    var script = document.createElement("script");
    script.src = "https://giscus.app/client.js";
    script.async = true;
    script.crossOrigin = "anonymous";
    script.setAttribute("data-repo", g.repo || C.repo);
    script.setAttribute("data-repo-id", g.repoId);
    script.setAttribute("data-category", g.category || "");
    script.setAttribute("data-category-id", g.categoryId);
    script.setAttribute("data-mapping", "specific");
    script.setAttribute("data-term", post.id);
    script.setAttribute("data-strict", "1");
    script.setAttribute("data-reactions-enabled", "1");
    script.setAttribute("data-emit-metadata", "0");
    script.setAttribute("data-input-position", "top");
    script.setAttribute("data-theme", g.theme || "light");
    script.setAttribute("data-lang", "zh-CN");
    script.setAttribute("data-loading", "lazy");
    holder.appendChild(script);
  }

  /* ---------------- 事件绑定 ---------------- */

  function bind() {
    if (!els.timeline) return;

    els.timeline.addEventListener("click", function (e) {
      var node = e.target.closest(".tl-node");
      if (node && node.dataset.id) openPost(node.dataset.id);
    });

    els.timeline.addEventListener("keydown", function (e) {
      if (e.key !== "Enter" && e.key !== " ") return;
      var node = e.target.closest(".tl-node");
      if (node && node.dataset.id) {
        e.preventDefault();
        openPost(node.dataset.id);
      }
    });

    var resizeTimer = null;
    window.addEventListener("resize", function () {
      if (!state.loaded) return;
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(renderTimeline, 200);
    });
  }

  /* ---------------- 激活（dock 切换到 blog 时调用） ---------------- */

  function activate() {
    if (!state.loaded) {
      loadManifest()
        .then(function () {
          requestAnimationFrame(renderTimeline);
          var wanted = idFromUrl();
          if (wanted) openPost(wanted, true);
        })
        .catch(function () {});
      return;
    }
    requestAnimationFrame(renderTimeline);
  }

  function idFromUrl() {
    try {
      var id = new URLSearchParams(location.search).get("p");
      if (id) return id;
      var hash = location.hash.replace(/^#/, "");
      if (hash.indexOf("post=") === 0) return hash.slice(5);
    } catch (e) {}
    return "";
  }

  /* ---------------- 对外接口 ---------------- */

  global.CBDBlog = {
    activate: activate,
    openPost: openPost,
    getPosts: function () {
      return state.posts;
    },
    load: loadManifest,
    setPosts: function (posts) {
      state.posts = normalize(posts);
      state.loaded = true;
      renderTimeline();
      updateCount();
    },
    setActive: function (id) {
      state.activeId = id;
      renderTimeline();
    }
  };

  /* ---------------- 启动 ---------------- */

  function init() {
    els.timeline = $("#timeline");
    els.tlScroll = $(".tl-scroll");
    els.count = $("#blogCount");
    els.reader = $("#blogReader");
    els.article = $("#blogArticle");
    els.comments = $("#blogComments");
    els.commentsBody = $("#commentsBody");
    if (!els.timeline) return;

    bind();

    /* 写文章按钮：只有本地存了令牌才显示 */
    var adminBtn = $("#blogAdminBtn");
    if (adminBtn) {
      var token = global.CBDBlogApi && global.CBDBlogApi.getToken();
      adminBtn.hidden = !token;
      adminBtn.addEventListener("click", function () {
        if (global.CBDBlogEditor) global.CBDBlogEditor.open();
      });
    }

    /* 隐藏入口：Ctrl+Shift+B 或地址栏 #admin / ?admin=1 */
    document.addEventListener("keydown", function (e) {
      if (e.ctrlKey && e.shiftKey && (e.key === "B" || e.key === "b")) {
        e.preventDefault();
        if (global.enterSite) global.enterSite();
        if (global.switchPage) global.switchPage("blog");
        activate();
        setTimeout(function () {
          if (global.CBDBlogEditor) global.CBDBlogEditor.open();
        }, 900);
      }
    });

    if (/admin/.test(location.hash) || new URLSearchParams(location.search).get("admin")) {
      setTimeout(function () {
        if (global.enterSite) global.enterSite();
        if (global.switchPage) global.switchPage("blog");
        activate();
        setTimeout(function () {
          if (global.CBDBlogEditor) global.CBDBlogEditor.open();
        }, 950);
      }, 300);
    }

    document.addEventListener("cbdblog:auth", function () {
      if (adminBtn) adminBtn.hidden = !(global.CBDBlogApi && global.CBDBlogApi.getToken());
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})(window);
