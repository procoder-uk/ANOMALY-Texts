# Writing ANØMALY content

Everything the application shows under **News & Updates** and the **Knowledge Base** comes from this repository. Changing text, adding articles, sections or images does not require a new application build.

## Quick start

1. Copy [`templates/article.md`](../templates/article.md) to `content/<collection>/<section>/<id>.md`.
2. Fill in the front matter, then write the article in Markdown.
3. Keep `status: draft` until it is ready, then set `status: published`.
4. Run `npm test` and `npm run validate`.
5. Open a pull request. Merging to `main` publishes it (see [PUBLISHING.md](PUBLISHING.md)).

Folder names are for people. The `collection` and `section` front matter fields decide where an article appears.

## Rules that must never be broken

- **Identifiers are permanent.** Bookmarks, read state and reading history refer to an article `id`. Never rename or reuse one.
- **Increase `revision`** every time you change a published article. A revised announcement is shown again to readers who dismissed it.
- **State facts only.** Do not describe a feature as working unless the released application really does it. Never invent measurements, evidence, photographs or test results. A sensor anomaly is not proof of paranormal activity.
- **Use real images you have the right to publish.** Label illustrations as illustrations.

## Article front matter

| Field | Required | Meaning |
|---|---|---|
| `id` | yes | Lower-case letters, digits, `.` and `-`, up to 80 characters. Unique across all collections. |
| `title` | yes | Up to 200 characters. |
| `collection` | yes | `news`, `knowledgebase`, or another declared collection. |
| `section` | yes | A section of that collection. |
| `status` | yes | `draft`, `published` or `archived`. Only `published` is deployed. |
| `revision` | yes | Whole number starting at 1. |
| `published_at` | yes | Quoted UTC time, for example `"2026-12-01T09:00:00Z"`. A future time schedules the article. |
| `expires_at` | no | The article disappears after this time. |
| `updated_at` | no | Shown as "Updated". |
| `summary` | no | Shown in lists. Strongly recommended. |
| `subtitle`, `author`, `source` | no | Shown in the reader. |
| `priority` | no | `normal`, `information`, `important`, `warning` or `critical`. See Announcements. |
| `pinned` | no | Listed first. |
| `featured` | no | Highlighted by the `featured` layout. |
| `order` | no | Lower numbers come first in lists other than timelines. |
| `tags` | no | Up to 30 words, included in search. |
| `related` | no | Article identifiers listed under the article. |
| `thumbnail`, `banner` | no | Image under `/assets/`. |
| `reading_time` | no | Minutes. |
| `enabled`, `min_app_version`, `max_app_version` | no | Hide an entry, or limit it to application version codes. |

Unknown fields are rejected, so spelling mistakes are caught.

## Collections and sections

Collections are declared in `content/collections.json`. Sections are declared in any `sections.json` under `content/`. The application's header opens the collections with the identifiers `news` and `knowledgebase`; other collections are reachable only through `article:` links until the application gains an entry point for them.

```json
{
  "id": "reading-charts",
  "parent": "measurement-guides",
  "collection": "knowledgebase",
  "title": "Reading Charts",
  "layout": "list",
  "order": 10
}
```

Sections may be nested up to five levels. A section with no visible articles is hidden unless `show_when_empty` is `true`. Other optional fields: `description`, `badge`, `icon` (a built-in symbol name such as `info`, `target`, `search` or `book`), `custom_icon` and `banner` (images), `default_expanded`, `published_at`, `expires_at`, `enabled`, `min_app_version`, `max_app_version`.

Collections accept `description`, `show_search` (default `true`) and `show_unread_count` (news always shows unread markers).

### Layouts

A collection's `layout` arranges its first page; a section's `layout` arranges that section.

| Layout | Presentation |
|---|---|
| `list` | Section rows, then article cards. Also used for unknown values. |
| `compact` | Section rows, then titles only. |
| `cards` | Section cards with descriptions and banners, then article cards with thumbnails. |
| `grid` | Two columns; one column on narrow screens or with large text. |
| `timeline` | Child sections become filter chips; every article below is listed newest first, pinned first. |
| `accordion` | Child sections expand in place. Set `default_expanded` to open one initially. |
| `featured` | Featured and pinned articles first, then sections and the rest. |
| `faq` | Each article title is a question that expands to show its body. |

## Announcements

An unread `news` article with priority `important`, `warning` or `critical` also appears as a notice on the application's home screen, most urgent first. Readers can open or dismiss it. Use `expires_at` so that notices do not linger. These are not system notifications, and delivery depends on the device having refreshed content.

## Markdown

Supported: headings, paragraphs, **bold**, *italic*, ~~strikethrough~~, `code`, fenced code blocks, bullet and numbered lists, task lists, tables (with column alignment), block quotes, horizontal rules, bare `https://` links, footnotes and images.

Not supported: raw HTML (it is ignored), remote images, `http://` links.

### Links

```markdown
[Another article](article:eq-emf)
[A heading on this page](#reading-the-axes)
[A website](https://example.org/)
```

Heading anchors are the heading text in lower case with punctuation removed and spaces replaced by hyphens. A repeated heading gets `-1`, `-2` and so on.

Published articles may not link to drafts or archived articles. Linking to a scheduled or expiring article produces a validation warning, and readers see "not available" while it is hidden.

### Callouts

```markdown
> [!NOTE]
> Also available: TIP, IMPORTANT, WARNING and CAUTION.
```

### Images and captions

```markdown
![Describe the image for screen readers](/assets/diagrams/measurement-axes.png "Optional caption shown below")
```

Put images under `assets/`. PNG, JPEG, WebP and GIF are accepted (GIF animation is not played), up to 8 MiB and 40 million pixels. Always write meaningful alternative text. Readers can open an image full screen and zoom it.

### Footnotes and task lists

```markdown
A claim that needs a source.[^source]

[^source]: Where it came from.

- [x] Done
- [ ] Not done
```

## Limits

| Item | Limit |
|---|---|
| Article body | 256 KiB |
| Manifest | 1 MiB, 2000 entries of each kind |
| Image | 8 MiB, 40 million pixels |
| Whole revision | 64 MiB |
| Section depth | 5 |
