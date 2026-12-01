/**
 * A plain web page for each published article, so that a shared link can be read in any browser.
 * The pages contain no scripts and the application never loads them.
 */
const escape = text => String(text).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const label = kind => kind[0] + kind.slice(1).toLowerCase();

export function articlePage(markdown, article, prefix) {
  const body = article.body.replace(/^((?:>\s*)+)\[!([A-Z]+)\][ \t]*(.*)$/gm,
    (_, quote, kind, title) => `${quote}**${title.trim() || label(kind)}**\n${quote.trimEnd()}`);
  const tokens = markdown.parse(body, {});
  const rewrite = list => {
    for (const token of list) {
      if (token.type === 'image') token.attrSet('src', '../../' + prefix + token.attrGet('src').replace(/^\//, ''));
      if (token.type === 'link_open') {
        const href = token.attrGet('href');
        if (href.startsWith('article:')) token.attrSet('href', '../' + href.slice(8).split('#')[0] + '/');
        else if (href.startsWith('https://')) token.attrSet('rel', 'noopener noreferrer');
      }
      if (token.children) rewrite(token.children);
    }
  };
  rewrite(tokens);
  const content = markdown.renderer.render(tokens, markdown.options, {});
  return `<!doctype html>
<html lang="en-GB">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src 'self'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'">
<title>${escape(article.title)} · ANØMALY</title>
<meta name="description" content="${escape(article.summary || article.title)}">
<style>
body{margin:0;background:#050505;color:#f5f5f5;font:16px/1.6 system-ui,sans-serif}
main{max-width:42rem;margin:0 auto;padding:16px}
a{color:#ff7900}img{max-width:100%;height:auto}
blockquote{margin:1em 0;padding:0 1em;border:1px solid #303030;border-radius:10px;background:#101010}
pre{overflow-x:auto;background:#101010;padding:12px;border-radius:10px}
table{display:block;overflow-x:auto;border-collapse:collapse}td,th{border:1px solid #303030;padding:6px 10px}
.meta{color:#a0a0a0;font-size:.85rem}
</style>
</head>
<body>
<main>
<p><a href="anomaly://article/${escape(article.id)}">Open in the ANØMALY app</a></p>
<p class="meta">${escape([String(article.published_at).slice(0, 10), article.source].filter(Boolean).join(' · '))}</p>
${content}</main>
</body>
</html>
`;
}
