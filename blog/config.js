/* ==========================================================================
   CBD Blog — 配置
   这个文件是「唯一需要你手动改的地方」，编辑器与时间轴都读它。
   ========================================================================== */
window.CBD_BLOG_CONFIG = {
  /* 仓库（Account/Repo）与分支 —— 文章会以 commit 的形式写进这里 */
  repo: "2185039680-arch/2185039680-arch.github.io",
  branch: "main",

  /* 线上地址前缀（用来拼图片的公网链接，换成自己的域名后改这里） */
  publicBase: "https://2185039680-arch.github.io",

  /* 文章存在哪里 */
  manifest: "blog/posts.json",      // 文章清单
  postsDir: "blog/posts",           // 每篇文章一个 .md 文件
  assetsDir: "blog/assets",         // 编辑器里上传的图片

  /* ------------------------------------------------------------------
     评论区（giscus，基于 GitHub Discussions）
     留空 = 只显示「评论区待接入」的占位卡片，不影响其它功能。
     启用步骤：
       1. 仓库 Settings → General → Features 勾选 Discussions
       2. 新建一个 Discussion 分类，例如「Blog Comments」
       3. 打开 https://giscus.app ，填仓库名，拿到 repoId / categoryId 粘到下面对应字段
     ------------------------------------------------------------------ */
  giscus: {
    repo: "2185039680-arch/2185039680-arch.github.io",
    repoId: "",
    category: "Blog Comments",
    categoryId: "",
    theme: "light"          // 也可填自定义主题 CSS 的完整网址
  }
};
