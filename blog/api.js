/* ==========================================================================
   CBD Blog — GitHub 写入通道
   只用一层：GitHub REST API + 你自己的 Personal Access Token。
   令牌存在浏览器 localStorage 里，不会进仓库、不会上传到别的地方。
   没有令牌的人只能读，不能改 —— 这就是「只有我能写」的实现方式。
   ========================================================================== */
(function (global) {
  "use strict";

  var CONFIG = global.CBD_BLOG_CONFIG || {};
  var API = "https://api.github.com";
  var TOKEN_KEY = "cbd_blog_github_token";

  /* ---------------- 令牌 ---------------- */
  function getToken() {
    try {
      return localStorage.getItem(TOKEN_KEY) || "";
    } catch (e) {
      return "";
    }
  }

  function setToken(token) {
    try {
      if (token) localStorage.setItem(TOKEN_KEY, token);
      else localStorage.removeItem(TOKEN_KEY);
    } catch (e) {}
  }

  /* ---------------- 请求封装 ---------------- */
  function request(method, path, body) {
    var headers = {
      Accept: "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28"
    };
    var token = getToken();
    if (token) headers.Authorization = "Bearer " + token;
    if (body) headers["Content-Type"] = "application/json";

    return fetch(API + path, {
      method: method,
      headers: headers,
      body: body ? JSON.stringify(body) : undefined,
      cache: "no-store"
    }).then(function (res) {
      return res.text().then(function (txt) {
        var data = null;
        try {
          data = txt ? JSON.parse(txt) : null;
        } catch (e) {
          data = txt;
        }
        if (!res.ok) {
          var msg = (data && data.message) || "HTTP " + res.status;
          var err = new Error(msg);
          err.status = res.status;
          err.data = data;
          throw err;
        }
        return data;
      });
    });
  }

  function repoPath() {
    return "/repos/" + CONFIG.repo;
  }

  /* ---------------- 身份校验 ---------------- */
  function verify() {
    return request("GET", "/user").then(function (user) {
      return request("GET", repoPath()).then(function (repo) {
        var canWrite = !!(repo.permissions && repo.permissions.push);
        return {
          login: user.login,
          avatar: user.avatar_url,
          canWrite: canWrite,
          isPrivate: !!repo.private
        };
      });
    });
  }

  /* ---------------- 一次性提交多个文件 ----------------
     changes: [{ path: "blog/posts/x.md", content: "…", encoding: "utf-8"|"base64" }]
              content 为 null → 删除该文件
     走 Git Data API：blob → tree → commit → 更新分支，
     所有文件在同一个 commit 里，不会出现「文章写了但清单没更新」的半截状态。
     ---------------------------------------------------------- */
  function commit(changes, message) {
    if (changes.length === 1 && changes[0].content === null) {
      throw new Error("nothing to commit");
    }
    var base = repoPath();
    var headSha = null;
    var baseTree = null;

    return request("GET", base + "/git/ref/heads/" + CONFIG.branch)
      .then(function (ref) {
        headSha = ref.object.sha;
        return request("GET", base + "/git/commits/" + headSha);
      })
      .then(function (c) {
        baseTree = c.tree.sha;
        return Promise.all(
          changes.map(function (ch) {
            if (ch.content === null) return Promise.resolve(null);
            return request("POST", base + "/git/blobs", {
              content: ch.content,
              encoding: ch.encoding || "utf-8"
            }).then(function (blob) {
              return { path: ch.path, mode: "100644", type: "blob", sha: blob.sha };
            });
          })
        );
      })
      .then(function (entries) {
        var tree = changes.map(function (ch, idx) {
          if (entries[idx]) return entries[idx];
          /* 删除：sha 置 null，Git 会把这个路径从 tree 里移掉 */
          return { path: ch.path, mode: "100644", type: "blob", sha: null };
        });
        return request("POST", base + "/git/trees", {
          base_tree: baseTree,
          tree: tree
        });
      })
      .then(function (tree) {
        return request("POST", base + "/git/commits", {
          message: message,
          tree: tree.sha,
          parents: [headSha]
        });
      })
      .then(function (newCommit) {
        return request("PATCH", base + "/git/refs/heads/" + CONFIG.branch, {
          sha: newCommit.sha,
          force: false
        }).then(function () {
          return newCommit;
        });
      });
  }

  /* ---------------- 图片上传 ---------------- */
  function fileToBase64(file) {
    return new Promise(function (resolve, reject) {
      var reader = new FileReader();
      reader.onload = function () {
        var result = String(reader.result);
        resolve(result.slice(result.indexOf(",") + 1));
      };
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  }

  function uploadImage(file) {
    var safeName = (file.name || "image.png")
      .replace(/[^\w.-]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .toLowerCase();
    var path = CONFIG.assetsDir + "/" + Date.now() + "-" + safeName;

    return fileToBase64(file)
      .then(function (b64) {
        return commit(
          [{ path: path, content: b64, encoding: "base64" }],
          "blog: 上传图片 " + path
        );
      })
      .then(function () {
        return (CONFIG.publicBase || "").replace(/\/$/, "") + "/" + path;
      });
  }

  global.CBDBlogApi = {
    getToken: getToken,
    setToken: setToken,
    verify: verify,
    commit: commit,
    uploadImage: uploadImage,
    config: CONFIG
  };
})(window);
