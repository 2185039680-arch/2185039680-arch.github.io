/* ==========================================================================
   CBD Blog — 极简 Markdown 渲染器
   不依赖任何外部库，离线也能预览。支持：
   标题 / 段落 / 粗体 / 斜体 / 删除线 / 行内代码 / 围栏代码块 /
   引用 / 有序无序列表（可嵌套）/ 链接 / 图片 / 表格 / 分隔线
   ========================================================================== */
(function (global) {
  "use strict";

  function esc(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  /* ---------------- 行内元素 ---------------- */
  function inline(text) {
    var codes = [];
    text = String(text == null ? "" : text);

    /* 行内代码先摘出来，避免内部的 * _ ` 被解析 */
    text = text.replace(/`([^`]+)`/g, function (m, c) {
      codes.push(c);
      return "\u0001" + (codes.length - 1) + "\u0001";
    });

    text = esc(text);

    /* 图片 ![alt](url) */
    text = text.replace(/!\[([^\]]*)\]\(([^)\s]+)\)/g, function (m, alt, src) {
      return '<img src="' + src + '" alt="' + alt + '" loading="lazy">';
    });

    /* 链接 [text](url) */
    text = text.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, function (m, label, href) {
      return '<a href="' + href + '" target="_blank" rel="noopener">' + label + "</a>";
    });

    /* 粗体、斜体、删除线 */
    text = text.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
    text = text.replace(/\*([^*]+)\*/g, "<em>$1</em>");
    text = text.replace(/~~([^~]+)~~/g, "<del>$1</del>");

    /* 还原行内代码 */
    text = text.replace(/\u0001(\d+)\u0001/g, function (m, idx) {
      return "<code>" + esc(codes[Number(idx)]) + "</code>";
    });

    return text;
  }

  /* ---------------- 列表（支持缩进嵌套） ---------------- */
  var LIST_RE = /^(\s*)([-*+]|\d+[.)])\s+(.*)$/;

  function parseList(lines, start) {
    var roots = [];
    var stack = []; /* { indent, node } */
    var i = start;

    function makeList(ordered) {
      return { ordered: ordered, items: [] };
    }

    while (i < lines.length) {
      var line = lines[i];

      if (!line.trim()) {
        var j = i + 1;
        while (j < lines.length && !lines[j].trim()) j++;
        if (j < lines.length && LIST_RE.test(lines[j])) {
          i = j;
          continue;
        }
        break;
      }

      var m = line.match(LIST_RE);

      if (!m) {
        /* 缩进的续行 → 接在上一项后面 */
        if (stack.length && /^\s{2,}/.test(line)) {
          var cur = stack[stack.length - 1].node;
          var last = cur.items[cur.items.length - 1];
          if (last) {
            last.text += "\n" + line.trim();
            i++;
            continue;
          }
        }
        break;
      }

      var indent = m[1].replace(/\t/g, "    ").length;
      var ordered = /\d/.test(m[2]);
      var body = m[3];

      while (stack.length && indent < stack[stack.length - 1].indent) stack.pop();

      if (
        stack.length &&
        indent === stack[stack.length - 1].indent &&
        stack[stack.length - 1].node.ordered !== ordered
      ) {
        stack.pop();
      }

      var top = stack[stack.length - 1];

      if (!top || indent !== top.indent) {
        var newList = makeList(ordered);
        if (top) {
          var parentItem = top.node.items[top.node.items.length - 1];
          if (!parentItem) break;
          parentItem.children.push(newList);
        } else {
          roots.push(newList);
        }
        stack.push({ indent: indent, node: newList });
        top = stack[stack.length - 1];
      }

      top.node.items.push({ text: body, children: [] });
      i++;
    }

    function renderNode(node) {
      var tag = node.ordered ? "ol" : "ul";
      var html = "<" + tag + ">";
      node.items.forEach(function (it) {
        var inner = inline(it.text).replace(/\n/g, "<br>");
        inner += it.children.map(renderNode).join("");
        html += "<li>" + inner + "</li>";
      });
      return html + "</" + tag + ">";
    }

    return { html: roots.map(renderNode).join(""), next: i };
  }

  /* ---------------- 表格 ---------------- */
  function parseTable(lines, start) {
    var raw = [];
    var i = start;
    while (i < lines.length && /^\|/.test(lines[i].trim())) {
      raw.push(lines[i].trim());
      i++;
    }
    var rows = raw.map(function (r) {
      return r
        .replace(/^\|/, "")
        .replace(/\|$/, "")
        .split("|")
        .map(function (c) {
          return c.trim();
        });
    });
    if (rows.length < 2) return { html: "", next: i };

    var head = rows[0];
    var body = rows.slice(2);
    var thead =
      "<tr>" +
      head
        .map(function (c) {
          return "<th>" + inline(c) + "</th>";
        })
        .join("") +
      "</tr>";
    var tbody = body
      .map(function (r) {
        while (r.length < head.length) r.push("");
        return (
          "<tr>" +
          r
            .map(function (c) {
              return "<td>" + inline(c) + "</td>";
            })
            .join("") +
          "</tr>"
        );
      })
      .join("");

    return {
      html:
        '<table class="md-table"><thead>' +
        thead +
        "</thead><tbody>" +
        tbody +
        "</tbody></table>",
      next: i
    };
  }

  /* ---------------- 块级解析 ---------------- */
  function render(src) {
    src = String(src == null ? "" : src)
      .replace(/\r\n?/g, "\n")
      .replace(/\t/g, "    ");

    var lines = src.split("\n");
    var out = [];
    var i = 0;

    while (i < lines.length) {
      var line = lines[i];

      if (!line.trim()) {
        i++;
        continue;
      }

      /* 围栏代码块 */
      var fence = line.match(/^```([\w+#.-]*)\s*$/);
      if (fence) {
        var lang = fence[1] || "";
        i++;
        var buf = [];
        while (i < lines.length && !/^```\s*$/.test(lines[i])) {
          buf.push(lines[i]);
          i++;
        }
        i++;
        out.push(
          '<pre class="md-code"' +
            (lang ? ' data-lang="' + esc(lang) + '"' : "") +
            "><code>" +
            esc(buf.join("\n")) +
            "</code></pre>"
        );
        continue;
      }

      /* 标题 */
      var h = line.match(/^(#{1,6})\s+(.*)$/);
      if (h) {
        var lv = h[1].length;
        out.push(
          "<h" + lv + ">" + inline(h[2].replace(/\s*#+\s*$/, "")) + "</h" + lv + ">"
        );
        i++;
        continue;
      }

      /* 分隔线 */
      if (/^(\*\s*){3,}$|^(-\s*){3,}$|^(_\s*){3,}$/.test(line.trim())) {
        out.push("<hr>");
        i++;
        continue;
      }

      /* 表格 */
      if (/^\|/.test(line.trim()) && lines[i + 1] && /^\|?\s*:?-{2,}/.test(lines[i + 1].trim())) {
        var tb = parseTable(lines, i);
        if (tb.html) {
          out.push(tb.html);
          i = tb.next;
          continue;
        }
      }

      /* 引用 */
      if (/^>\s?/.test(line)) {
        var quote = [];
        while (i < lines.length && /^>\s?/.test(lines[i])) {
          quote.push(lines[i].replace(/^>\s?/, ""));
          i++;
        }
        out.push("<blockquote>" + render(quote.join("\n")) + "</blockquote>");
        continue;
      }

      /* 列表 */
      if (LIST_RE.test(line)) {
        var lr = parseList(lines, i);
        out.push(lr.html);
        i = lr.next;
        continue;
      }

      /* 段落 */
      var para = [];
      while (
        i < lines.length &&
        lines[i].trim() &&
        !/^(```|#{1,6}\s|>|\s*([-*+]|\d+[.)])\s+|(\*\s*){3,}$|(-\s*){3,}$|\|)/.test(lines[i])
      ) {
        para.push(lines[i]);
        i++;
      }
      if (!para.length) {
        /* 兜底：避免死循环 */
        out.push("<p>" + inline(line) + "</p>");
        i++;
        continue;
      }
      out.push("<p>" + inline(para.join("\n")).replace(/\n/g, "<br>") + "</p>");
    }

    return out.join("\n");
  }

  global.CBDMarkdown = { render: render, inline: inline, escape: esc };
})(window);
