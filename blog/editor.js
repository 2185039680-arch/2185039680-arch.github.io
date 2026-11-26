/* ==========================================================================
   CBD Blog — 写作台（文章编辑器）
   功能：Markdown 写作 / 实时预览 / 图片上传 / 草稿自动保存 /
        一键发布（写进 GitHub 仓库）/ 文章列表 / 删除
   ========================================================================== */
(function (global) {
  "use strict";

  var C = global.CBD_BLOG_CONFIG || {};
  var Api = global.CBDBlogApi;
  var MD = global.CBDMarkdown;

  var DRAFT_KEY = "cbd_blog_draft_v1";
  var TOKEN_HINT = "https://github.com/settings/personal-access-tokens/new";

  var state = {
    open: false,
    view: "split",          /* split | edit | preview */
    post: null,             /* {id, file} 为空表示新文章 */
    posts: [],              /* 清单副本 */
    dirty: false,
    busy: false,
    user: null,
    saveTimer: null,
    previewTimer: null
  };

  var els = {};
  var root = null;

  /* ---------------- 小工具 ---------------- */

  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function today() {
    var d = new Date();
    var p = function (n) {
      return String(n).padStart(2, "0");
    };
    return d.getFullYear() + "-" + p(d.getMonth() + 1) + "-" + p(d.getDate());
  }

  function hashStr(s) {
    var h = 0;
    for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
    return h.toString(36).slice(0, 5);
  }

  function toast(msg, type) {
    var el = els.edToast;
    if (!el) return;
    el.textContent = msg;
    el.className = "ed-toast is-show" + (type === "error" ? " is-error" : "");
    clearTimeout(el._t);
    el._t = setTimeout(function () {
      el.className = "ed-toast";
    }, 3600);
  }

  /* ---------------- 构建 DOM ---------------- */

  var TOOLBAR = [
    { cmd: "h1", label: "H1", title: "一级标题" },
    { cmd: "h2", label: "H2", title: "二级标题" },
    { cmd: "h3", label: "H3", title: "三级标题" },
    { sep: true },
    { cmd: "bold", label: "<b>B</b>", title: "粗体（Ctrl+B）" },
    { cmd: "italic", label: "<i>I</i>", title: "斜体（Ctrl+I）" },
    { cmd: "strike", label: "<s>S</s>", title: "删除线" },
    { cmd: "code", label: "&lt;/&gt;", title: "行内代码" },
    { sep: true },
    { cmd: "ul", label: "•", title: "无序列表" },
    { cmd: "ol", label: "1.", title: "有序列表" },
    { cmd: "quote", label: "❝", title: "引用" },
    { cmd: "todolist", label: "☐", title: "待办项" },
    { sep: true },
    { cmd: "link", label: "链接", title: "插入链接（Ctrl+K）" },
    { cmd: "image", label: "图片", title: "插入图片（可直接粘贴）" },
    { cmd: "table", label: "表格", title: "插入表格" },
    { cmd: "hr", label: "—", title: "分隔线" }
  ];

  function build() {
    root = document.createElement("div");
    root.className = "ed-root";
    root.innerHTML =
      '<div class="ed-mask" data-close="1"></div>' +
      '<div class="ed-panel" role="dialog" aria-modal="true" aria-label="文章编辑器">' +
        '<header class="ed-head">' +
          '<div class="ed-head-left">' +
            '<span class="ed-mark"></span>' +
            '<h2 class="ed-head-title">写作台</h2>' +
            '<span class="ed-auth" id="edAuth">未登录 · 只能存草稿</span>' +
          '</div>' +
          '<div class="ed-head-right">' +
            '<div class="ed-viewswitch" id="edViewSwitch">' +
              '<button data-view="edit">编辑</button>' +
              '<button data-view="split" class="is-on">分栏</button>' +
              '<button data-view="preview">预览</button>' +
            '</div>' +
            '<button class="ed-btn" id="edManageBtn">文章列表</button>' +
            '<button class="ed-btn" id="edTokenBtn">令牌</button>' +
            '<button class="ed-btn ed-btn--ghost" id="edCloseBtn">返回</button>' +
          '</div>' +
        '</header>' +
        '<div class="ed-draft" id="edDraft" hidden>' +
          '<span>发现上次没发布完的草稿</span>' +
          '<button class="ed-mini" id="edDraftRestore">恢复</button>' +
          '<button class="ed-mini" id="edDraftDrop">丢弃</button>' +
        '</div>' +
        '<div class="ed-fields">' +
          '<input class="ed-input ed-input--title" id="edTitle" placeholder="给这篇文章起个标题" />' +
          '<div class="ed-field-row">' +
            '<label class="ed-field"><span>日期</span><input type="date" class="ed-input" id="edDate" /></label>' +
            '<label class="ed-field"><span>分类标签</span><input class="ed-input" id="edTags" placeholder="随笔, 光学, 记录" /></label>' +
            '<label class="ed-field ed-field--grow"><span>摘要</span><input class="ed-input" id="edSummary" placeholder="一句话，显示在时间轴上" /></label>' +
          '</div>' +
        '</div>' +
        '<div class="ed-toolbar" id="edToolbar"></div>' +
        '<div class="ed-split" id="edSplit">' +
          '<textarea class="ed-textarea" id="edText" spellcheck="false" placeholder="用 Markdown 写正文。支持标题、列表、代码块、表格、图片……"></textarea>' +
          '<div class="ed-preview md-body" id="edPreview"></div>' +
        '</div>' +
        '<div class="ed-list" id="edList" hidden></div>' +
        '<footer class="ed-foot">' +
          '<div class="ed-foot-left">' +
            '<span id="edStats">0 字</span>' +
            '<span class="ed-sep"></span>' +
            '<span id="edState">新文章</span>' +
          '</div>' +
          '<div class="ed-foot-right">' +
            '<button class="ed-btn ed-btn--danger" id="edDeleteBtn" hidden>删除</button>' +
            '<button class="ed-btn" id="edNewBtn">新建</button>' +
            '<button class="ed-btn ed-btn--primary" id="edPublishBtn">发布</button>' +
          '</div>' +
        '</footer>' +
        '<div class="ed-token" id="edTokenPanel" hidden>' +
          '<div class="ed-token-box">' +
            '<h3>GitHub 访问令牌</h3>' +
            '<p>只有持有这个令牌的人能往仓库里写文章 —— 也就是只有你。' +
            '令牌只保存在这台电脑的浏览器里，不会写进代码。</p>' +
            '<ol>' +
              '<li>打开 <a href="' + TOKEN_HINT + '" target="_blank" rel="noopener">GitHub → 新建令牌</a></li>' +
              '<li>Repository access 选 <b>Only select repositories</b> → <b>' + esc(C.repo || "你的仓库") + '</b></li>' +
              '<li>Permissions → Contents 设为 <b>Read and write</b></li>' +
              '<li>生成后复制 <code>github_pat_…</code> 粘到下面</li>' +
            '</ol>' +
            '<input class="ed-input" id="edTokenInput" placeholder="粘贴令牌" autocomplete="off" spellcheck="false" />' +
            '<div class="ed-token-actions">' +
              '<button class="ed-btn" id="edTokenClear">清除令牌</button>' +
              '<button class="ed-btn ed-btn--primary" id="edTokenSave">验证并保存</button>' +
            '</div>' +
            '<div class="ed-token-msg" id="edTokenMsg"></div>' +
          '</div>' +
        '</div>' +
        '<div class="ed-toast" id="edToast"></div>' +
      '</div>';

    document.body.appendChild(root);

    [
      "edAuth", "edTitle", "edDate", "edTags", "edSummary", "edText",
      "edPreview", "edToolbar", "edSplit", "edList", "edStats", "edState",
      "edPublishBtn", "edDeleteBtn", "edNewBtn", "edManageBtn", "edTokenBtn",
      "edCloseBtn", "edToast", "edTokenPanel", "edTokenInput", "edTokenMsg",
      "edTokenSave", "edTokenClear", "edTokenHint", "edDraft", "edDraftRestore",
      "edDraftDrop", "edViewSwitch"
    ].forEach(function (id) {
      els[id] = root.querySelector("#" + id);
    });

    els.edPanel = root.querySelector(".ed-panel");
    els.edFields = root.querySelector(".ed-fields");

    /* 工具栏 */
    TOOLBAR.forEach(function (item) {
      if (item.sep) {
        var sp = document.createElement("span");
        sp.className = "ed-tb-sep";
        els.edToolbar.appendChild(sp);
        return;
      }
      var b = document.createElement("button");
      b.className = "ed-tb";
      b.type = "button";
      b.title = item.title;
      b.dataset.cmd = item.cmd;
      b.innerHTML = item.label;
      b.addEventListener("click", function () {
        runCommand(item.cmd);
      });
      els.edToolbar.appendChild(b);
    });

    bind();
    refreshAuth();
  }

  /* ---------------- 事件 ---------------- */

  function bind() {
    root.addEventListener("click", function (e) {
      if (e.target.closest('[data-close="1"]')) close();
    });

    els.edCloseBtn.addEventListener("click", close);
    els.edNewBtn.addEventListener("click", function () {
      if (state.dirty && !confirm("当前有未发布的改动，确定新建吗？")) return;
      resetPost();
    });
    els.edPublishBtn.addEventListener("click", publish);
    els.edDeleteBtn.addEventListener("click", removePost);
    els.edManageBtn.addEventListener("click", toggleList);
    els.edTokenBtn.addEventListener("click", function () {
      els.edTokenPanel.hidden = false;
      els.edTokenInput.focus();
    });
    els.edTokenPanel.addEventListener("click", function (e) {
      if (e.target === els.edTokenPanel) els.edTokenPanel.hidden = true;
    });
    els.edTokenSave.addEventListener("click", saveToken);
    els.edTokenClear.addEventListener("click", function () {
      Api.setToken("");
      state.user = null;
      refreshAuth();
      els.edTokenMsg.textContent = "已清除";
      document.dispatchEvent(new Event("cbdblog:auth"));
    });

    els.edViewSwitch.addEventListener("click", function (e) {
      var btn = e.target.closest("button[data-view]");
      if (btn) setView(btn.dataset.view);
    });

    els.edText.addEventListener("input", onInput);
    els.edText.addEventListener("keydown", onKeydown);
    els.edText.addEventListener("paste", onPaste);
    ["edTitle", "edDate", "edTags", "edSummary"].forEach(function (id) {
      els[id].addEventListener("input", onInput);
    });

    /* 文章列表里点击行 */
    els.edList.addEventListener("click", function (e) {
      var act = e.target.closest("[data-act]");
      if (!act) return;
      var id = act.dataset.id;
      var post = state.posts.find(function (p) {
        return p.id === id;
      });
      if (!post) return;
      if (act.dataset.act === "edit") {
        els.edList.hidden = true;
        els.edSplit.hidden = false;
        els.edPanel.classList.remove("is-list");
        loadPost(post);
      } else if (act.dataset.act === "del") {
        if (confirm("删除《" + post.title + "》？会提交一次删除到 GitHub。")) {
          deleteById(post);
        }
      }
    });

    document.addEventListener("keydown", function (e) {
      if (!state.open) return;
      if (e.key === "Escape") {
        if (!els.edTokenPanel.hidden) {
          els.edTokenPanel.hidden = true;
          return;
        }
        close();
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        publish();
      }
    });

    els.edDraftRestore.addEventListener("click", restoreDraft);
    els.edDraftDrop.addEventListener("click", function () {
      clearDraft();
      els.edDraft.hidden = true;
    });
  }

  function onKeydown(e) {
    var ta = els.edText;

    if (e.key === "Tab") {
      e.preventDefault();
      var s = ta.selectionStart;
      var v = ta.value;
      if (e.shiftKey) {
        /* 反缩进 */
        var lineStart = v.lastIndexOf("\n", s - 1) + 1;
        if (v.slice(lineStart, lineStart + 2) === "  ") {
          ta.setRangeText("", lineStart, lineStart + 2, "preserve");
        }
      } else {
        ta.setRangeText("  ", s, ta.selectionEnd, "end");
      }
      onInput();
      return;
    }

    if (e.ctrlKey || e.metaKey) {
      var k = e.key.toLowerCase();
      if (k === "b") {
        e.preventDefault();
        surround("**", "**");
      } else if (k === "i") {
        e.preventDefault();
        surround("*", "*");
      } else if (k === "k") {
        e.preventDefault();
        runCommand("link");
      }
    }
  }

  function onPaste(e) {
    var items = (e.clipboardData || {}).items;
    if (!items) return;
    for (var i = 0; i < items.length; i++) {
      if (items[i].type && items[i].type.indexOf("image") === 0) {
        e.preventDefault();
        var file = items[i].getAsFile();
        if (file) insertImageFile(file);
        return;
      }
    }
  }

  function onInput() {
    state.dirty = true;
    updateStats();
    clearTimeout(state.previewTimer);
    state.previewTimer = setTimeout(updatePreview, 160);
    clearTimeout(state.saveTimer);
    state.saveTimer = setTimeout(saveDraft, 700);
    updateStateLabel();
  }

  /* ---------------- 视图切换 ---------------- */

  function setView(view) {
    state.view = view;
    els.edSplit.dataset.view = view;
    els.edViewSwitch.querySelectorAll("button").forEach(function (b) {
      b.classList.toggle("is-on", b.dataset.view === view);
    });
  }

  /* ---------------- Markdown 编辑操作 ---------------- */

  function surround(before, after) {
    var ta = els.edText;
    var s = ta.selectionStart;
    var e = ta.selectionEnd;
    var sel = ta.value.slice(s, e);
    ta.setRangeText(before + sel + after, s, e, "end");
    if (!sel) {
      ta.selectionStart = ta.selectionEnd = s + before.length;
    }
    ta.focus();
    onInput();
  }

  function prefixLines(prefix) {
    var ta = els.edText;
    var v = ta.value;
    var s = ta.selectionStart;
    var e = ta.selectionEnd;
    var start = v.lastIndexOf("\n", s - 1) + 1;
    var end = v.indexOf("\n", e);
    if (end === -1) end = v.length;
    var block = v.slice(start, end);
    var lines = block.split("\n").map(function (l) {
      return l.startsWith(prefix) ? l : prefix + l;
    });
    ta.setRangeText(lines.join("\n"), start, end, "end");
    ta.focus();
    onInput();
  }

  function insertAtCursor(text) {
    var ta = els.edText;
    var s = ta.selectionStart;
    var e = ta.selectionEnd;
    ta.setRangeText(text, s, e, "end");
    ta.focus();
    onInput();
  }

  function runCommand(cmd) {
    var ta = els.edText;
    switch (cmd) {
      case "h1":
        prefixLines("# ");
        break;
      case "h2":
        prefixLines("## ");
        break;
      case "h3":
        prefixLines("### ");
        break;
      case "bold":
        surround("**", "**");
        break;
      case "italic":
        surround("*", "*");
        break;
      case "strike":
        surround("~~", "~~");
        break;
      case "code":
        surround("`", "`");
        break;
      case "ul":
        prefixLines("- ");
        break;
      case "ol":
        prefixLines("1. ");
        break;
      case "quote":
        prefixLines("> ");
        break;
      case "todolist":
        prefixLines("- [ ] ");
        break;
      case "hr":
        insertAtCursor("\n\n---\n\n");
        break;
      case "link": {
        var s = ta.selectionStart;
        var e = ta.selectionEnd;
        var label = ta.value.slice(s, e) || "链接文字";
        insertAtCursor("[" + label + "](https://)");
        break;
      }
      case "table":
        insertAtCursor(
          "\n\n| 项目 | 说明 |\n| --- | --- |\n| 第一行 | 内容 |\n| 第二行 | 内容 |\n\n"
        );
        break;
      case "image":
        pickImage();
        break;
    }
    updatePreview();
  }

  /* ---------------- 图片 ---------------- */

  function pickImage() {
    var input = document.createElement("input");
    input.type = "file";
    input.accept = "image/*";
    input.addEventListener("change", function () {
      if (input.files && input.files[0]) insertImageFile(input.files[0]);
    });
    input.click();
  }

  function insertImageFile(file) {
    if (!Api.getToken()) {
      toast("上传图片需要先设置令牌", "error");
      els.edTokenPanel.hidden = false;
      return;
    }
    toast("上传中…");
    Api.uploadImage(file)
      .then(function (url) {
        var alt = file.name ? file.name.replace(/\.[^.]+$/, "") : "图片";
        insertAtCursor("\n\n![" + alt + "](" + url + ")\n\n");
        toast("图片已上传");
      })
      .catch(function (err) {
        toast("图片上传失败：" + err.message, "error");
      });
  }

  /* ---------------- 预览与统计 ---------------- */

  function updatePreview() {
    if (!els.edPreview) return;
    var src = els.edText.value.trim();
    els.edPreview.innerHTML = src
      ? MD.render(src)
      : '<p class="ed-empty">右边会实时显示排版后的样子</p>';
  }

  function updateStats() {
    var text = els.edText.value;
    var chars = text.replace(/\s/g, "").length;
    var minutes = Math.max(1, Math.round(chars / 400));
    els.edStats.textContent = chars + " 字 · 约 " + minutes + " 分钟";
  }

  function updateStateLabel() {
    var label = state.post ? "正在编辑：" + (els.edTitle.value || "无标题") : "新文章";
    if (state.dirty) label += " · 未发布";
    els.edState.textContent = label;
  }

  /* ---------------- 草稿 ---------------- */

  function saveDraft() {
    try {
      localStorage.setItem(
        DRAFT_KEY,
        JSON.stringify({
          id: state.post ? state.post.id : "",
          file: state.post ? state.post.file : "",
          title: els.edTitle.value,
          date: els.edDate.value,
          tags: els.edTags.value,
          summary: els.edSummary.value,
          body: els.edText.value,
          savedAt: Date.now()
        })
      );
    } catch (e) {}
  }

  function readDraft() {
    try {
      var raw = localStorage.getItem(DRAFT_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (e) {
      return null;
    }
  }

  function clearDraft() {
    try {
      localStorage.removeItem(DRAFT_KEY);
    } catch (e) {}
  }

  function checkDraft() {
    var d = readDraft();
    if (!d) return;
    var samePost = d.id === (state.post ? state.post.id : "");
    if (!samePost) return;
    els.edDraft.hidden = false;
  }

  function restoreDraft() {
    var d = readDraft();
    if (!d) return;
    els.edTitle.value = d.title || "";
    els.edDate.value = d.date || today();
    els.edTags.value = d.tags || "";
    els.edSummary.value = d.summary || "";
    els.edText.value = d.body || "";
    els.edDraft.hidden = true;
    state.dirty = true;
    updateStats();
    updatePreview();
    updateStateLabel();
    toast("草稿已恢复");
  }

  /* ---------------- 身份 ---------------- */

  function refreshAuth() {
    var token = Api.getToken();
    if (!token) {
      state.user = null;
      els.edAuth.textContent = "未登录 · 只能存草稿";
      els.edAuth.className = "ed-auth";
      els.edPublishBtn.textContent = "发布";
      document.dispatchEvent(new Event("cbdblog:auth"));
      return;
    }
    els.edAuth.textContent = "验证中…";
    Api.verify()
      .then(function (user) {
        state.user = user;
        if (user.canWrite) {
          els.edAuth.textContent = "已登录 · " + user.login;
          els.edAuth.className = "ed-auth is-on";
        } else {
          els.edAuth.textContent = "无写入权限 · " + user.login;
          els.edAuth.className = "ed-auth is-bad";
        }
        els.edPublishBtn.textContent = "发布";
        document.dispatchEvent(new Event("cbdblog:auth"));
      })
      .catch(function (err) {
        state.user = null;
        els.edAuth.textContent = "令牌失效";
        els.edAuth.className = "ed-auth is-bad";
        if (err.status === 401) {
          Api.setToken("");
          document.dispatchEvent(new Event("cbdblog:auth"));
        }
      });
  }

  function saveToken() {
    var token = els.edTokenInput.value.trim();
    if (!token) return;
    els.edTokenMsg.textContent = "验证中…";
    Api.setToken(token);
    Api.verify()
      .then(function (user) {
        if (!user.canWrite) {
          els.edTokenMsg.textContent = "这个账号对仓库没有写入权限";
          return;
        }
        els.edTokenMsg.textContent = "已保存，欢迎回来 " + user.login;
        state.user = user;
        handleAuthChange();
        els.edTokenInput.value = "";
        setTimeout(function () {
          els.edTokenPanel.hidden = true;
        }, 900);
      })
      .catch(function (err) {
        Api.setToken("");
        els.edTokenMsg.textContent = "验证失败：" + err.message;
      });
  }

  function handleAuthChange() {
    refreshAuth();
    document.dispatchEvent(new Event("cbdblog:auth"));
  }

  /* ---------------- 文章数据 ---------------- */

  function ensurePosts() {
    if (global.CBDBlog && global.CBDBlog.getPosts().length) {
      state.posts = global.CBDBlog.getPosts().slice();
      return Promise.resolve(state.posts);
    }
    if (!global.CBDBlog) return Promise.resolve([]);
    return global.CBDBlog.load().then(function (posts) {
      state.posts = posts.slice();
      return state.posts;
    });
  }

  function collect() {
    return {
      title: els.edTitle.value.trim(),
      date: els.edDate.value || today(),
      tags: els.edTags.value
        .split(/[,，\s]+/)
        .map(function (t) {
          return t.trim();
        })
        .filter(Boolean),
      summary: els.edSummary.value.trim(),
      body: els.edText.value
    };
  }

  function fill(post, body) {
    els.edTitle.value = post.title || "";
    els.edDate.value = post.date || today();
    els.edTags.value = (post.tags || []).join(", ");
    els.edSummary.value = post.summary || "";
    els.edText.value = body || "";
    els.edDate.value = els.edDate.value || today();
    state.dirty = false;
    updateStats();
    updatePreview();
    updateStateLabel();
  }

  function resetPost() {
    state.post = null;
    fill({ title: "", date: today(), tags: [], summary: "" }, "");
    els.edDeleteBtn.hidden = true;
    els.edList.hidden = true;
    els.edSplit.hidden = false;
    els.edPanel.classList.remove("is-list");
    els.edText.focus();
    checkDraft();
  }

  function loadPost(post) {
    var file = post.file;
    els.edSplit.hidden = false;
    els.edPreview.innerHTML = '<p class="ed-empty">正在读文章…</p>';
    fetch(file + "?t=" + Date.now(), { cache: "no-store" })
      .then(function (res) {
        if (!res.ok) throw new Error("HTTP " + res.status);
        return res.text();
      })
      .then(function (body) {
        state.post = { id: post.id, file: file };
        fill(post, body);
        els.edDeleteBtn.hidden = false;
        els.edList.hidden = true;
        els.edSplit.hidden = false;
        els.edPanel.classList.remove("is-list");
        checkDraft();
      })
      .catch(function (err) {
        toast("读取失败：" + err.message, "error");
      });
  }

  /* ---------------- 发布 ---------------- */

  /* 提交前重新拉一次线上清单，避免本地视图过期把别人的（其实是自己的）文章覆盖掉 */
  function freshManifest() {
    return fetch((C.manifest || "blog/posts.json") + "?t=" + Date.now(), {
      cache: "no-store"
    })
      .then(function (res) {
        return res.ok ? res.json() : { posts: [] };
      })
      .catch(function () {
        return { posts: [] };
      });
  }

  function sortPosts(list) {
    return list.slice().sort(function (a, b) {
      if (a.date === b.date) return String(a.title).localeCompare(String(b.title));
      return a.date < b.date ? 1 : -1;
    });
  }

  function makeId(post, list) {
    var date = (post.date || today()).replace(/-/g, "");
    var base = date + "-" + hashStr(post.title || "untitled");
    var id = base;
    var n = 2;
    var ids = (list || []).map(function (p) {
      return p.id;
    });
    while (ids.indexOf(id) >= 0) id = base + "-" + n++;
    return id;
  }

  function setBusy(busy) {
    state.busy = busy;
    els.edPublishBtn.disabled = busy;
    els.edDeleteBtn.disabled = busy;
    els.edPublishBtn.textContent = busy ? "提交中…" : "发布";
  }

  function publish() {
    if (state.busy) return;
    if (!Api.getToken()) {
      toast("发布需要先设置一次令牌", "error");
      els.edTokenPanel.hidden = false;
      return;
    }

    var post = collect();
    if (!post.title) {
      toast("先给文章起个标题", "error");
      els.edTitle.focus();
      return;
    }
    if (!post.body.trim()) {
      toast("正文还是空的", "error");
      els.edText.focus();
      return;
    }

    var isNew = !state.post;

    setBusy(true);
    freshManifest()
      .then(function (data) {
        var list = (data && data.posts) || [];
        var id = isNew ? makeId(post, list) : state.post.id;
        var file = (C.postsDir || "blog/posts") + "/" + id + ".md";

        var entry = {
          id: id,
          title: post.title,
          date: post.date,
          tags: post.tags,
          summary: post.summary,
          file: file
        };
        var idx = list.findIndex(function (p) {
          return p.id === id;
        });
        if (idx >= 0) list[idx] = entry;
        else list.push(entry);
        list = sortPosts(list);

        var manifest = JSON.stringify({ posts: list }, null, 2) + "\n";
        var message = "blog: " + (isNew ? "发布" : "更新") + " 《" + entry.title + "》";

        return Api.commit(
          [
            { path: file, content: post.body },
            { path: C.manifest || "blog/posts.json", content: manifest }
          ],
          message
        ).then(function (commit) {
          state.post = { id: id, file: file };
          state.posts = list;
          state.dirty = false;
          clearDraft();
          els.edDeleteBtn.hidden = false;
          els.edDraft.hidden = true;
          if (global.CBDBlog) global.CBDBlog.setPosts(list);
          updateStateLabel();
          toast(
            "已提交 " + String(commit.sha).slice(0, 7) + " · 约 1 分钟后线上生效"
          );
        });
      })
      .catch(function (err) {
        toast(
          "提交失败：" +
            err.message +
            (err.status === 401 ? "（令牌可能失效，点右上角「令牌」重设）" : ""),
          "error"
        );
      })
      .then(function () {
        setBusy(false);
      });
  }

  function removePost() {
    if (!state.post) return;
    var post = state.posts.find(function (p) {
      return p.id === state.post.id;
    });
    if (!post) return;
    if (!confirm("删除《" + post.title + "》？会提交一次删除到 GitHub。")) return;
    deleteById(post);
  }

  function deleteById(post) {
    if (state.busy) return;
    if (!Api.getToken()) {
      toast("删除需要先设置令牌", "error");
      return;
    }

    setBusy(true);
    freshManifest()
      .then(function (data) {
        var list = ((data && data.posts) || []).filter(function (p) {
          return p.id !== post.id;
        });
        var manifest = JSON.stringify({ posts: sortPosts(list) }, null, 2) + "\n";

        return Api.commit(
          [
            { path: post.file, content: null },
            { path: C.manifest || "blog/posts.json", content: manifest }
          ],
          "blog: 删除 《" + post.title + "》"
        ).then(function () {
          state.posts = list;
          if (global.CBDBlog) global.CBDBlog.setPosts(list);
          if (state.post && state.post.id === post.id) resetPost();
          renderList();
          toast("已删除");
        });
      })
      .catch(function (err) {
        toast("删除失败：" + err.message, "error");
      })
      .then(function () {
        setBusy(false);
      });
  }

  /* ---------------- 文章列表 ---------------- */

  function toggleList() {
    if (!els.edList.hidden) {
      els.edList.hidden = true;
      els.edSplit.hidden = false;
      els.edPanel.classList.remove("is-list");
      return;
    }
    ensurePosts().then(function () {
      renderList();
      els.edList.hidden = false;
      els.edSplit.hidden = true;
      els.edPanel.classList.add("is-list");
    });
  }

  function renderList() {
    if (!els.edList) return;
    var list = state.posts;
    if (!list.length) {
      els.edList.innerHTML = '<div class="ed-list-empty">还没有文章，点「新建」写第一篇。</div>';
      return;
    }
    els.edList.innerHTML =
      '<div class="ed-list-head"><span>共 ' + list.length + ' 篇</span>' +
      '<span>点击「编辑」载入写作台</span></div>' +
      list
        .map(function (p) {
          return (
            '<div class="ed-list-row">' +
            '<span class="ed-list-date">' + esc(p.date || "—") + "</span>" +
            '<span class="ed-list-title">' + esc(p.title) + "</span>" +
            '<span class="ed-list-tags">' +
            (p.tags || [])
              .map(function (t) {
                return "<i>" + esc(t) + "</i>";
              })
              .join("") +
            "</span>" +
            '<span class="ed-list-actions">' +
            '<button class="ed-mini" data-act="edit" data-id="' + esc(p.id) + '">编辑</button>' +
            '<button class="ed-mini ed-mini--danger" data-act="del" data-id="' + esc(p.id) + '">删除</button>' +
            "</span>" +
            "</div>"
          );
        })
        .join("");
  }

  /* ---------------- 对外 ---------------- */

  function open(post) {
    if (!root) build();
    root.classList.add("is-open");
    state.open = true;
    setView(state.view);
    refreshAuth();

    ensurePosts().then(function () {
      if (post) loadPost(post);
      else {
        resetPost();
      }
    });
  }

  function close() {
    if (state.dirty) saveDraft();
    root.classList.remove("is-open");
    state.open = false;
  }

  global.CBDBlogEditor = {
    open: open,
    close: close,
    isOpen: function () {
      return state.open;
    }
  };
})(window);
