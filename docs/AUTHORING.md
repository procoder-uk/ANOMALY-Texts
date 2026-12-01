# Writing ANØMALY content

Everything the application shows under **News & Updates** and the **Knowledge Base** comes from this repository. Changing text, adding articles, sections, collections or images does not require a new application build.

## Quick start

1. Copy [`templates/article.md`](../templates/article.md) to `content/<collection>/<section>/<id>.md`.
2. Fill in the front matter, then write the article in Markdown.
3. Keep `status: draft` until it is ready, then set `status: published`.
4. Run `npm test` and `npm run validate`.
5. Open a pull request. Merging to `main` publishes it (see [PUBLISHING.md](PUBLISHING.md)).

Every `.md` file under `content/` is discovered automatically. Folder names are for people; the `collection` and `section` fields decide where an article appears.

## Rules that must never be broken

- **Identifiers are permanent.** Bookmarks, reading history and shared links refer to an article `id`. Never rename or reuse one.
- **Increase `revision`** every time you change a published article. Readers who read the earlier version see an "Updated" marker, and a revised announcement is shown again.
- **State facts only.** Do not describe a feature as working unless the released application really does it; label planned work as planned. Never invent measurements, evidence, photographs or test results. A sensor anomaly is not proof of paranormal activity.
- **Use real images you have the right to publish.** Label illustrations as illustrations.

## Article fields

| Field | Required | Meaning |
|---|---|---|
| `id` | yes | Lower-case letters, digits, `.` and `-`, up to 80 characters. Unique across all collections. |
| `title` | yes | Up to 200 characters. |
| `collection` | yes | A declared collection, such as `news` or `knowledgebase`. |
| `section` | yes | A section of that collection. |
| `status` | yes | `draft`, `published` or `archived`. Only `published` is deployed. |
| `revision` | yes | Whole number starting at 1. |
| `published_at` | yes | Quoted time, for example `"2026-12-01T09:00:00Z"`. A future time schedules the article. |
| `expires_at` | no | The article disappears after this time. |
| `updated_at` | no | Shown as "Updated". |
| `summary` | no | Shown in lists, search results and shared web pages. Strongly recommended. |
| `subtitle`, `author`, `source` | no | Shown in the reader. |
| `priority` | no | `normal`, `information`, `important`, `warning` or `critical`. See Announcements. |
| `pinned` | no | Listed first. |
| `featured` | no | Highlighted by the `featured` layout. |
| `order` | no | Lower numbers come first, except in timelines. Also sets previous and next order. |
| `tags` | no | Up to 30 words, included in search. |
| `related` | no | Article identifiers listed under the article. |
| `thumbnail` | no | Image under `/assets/` shown on cards. |
| `banner` | no | Image under `/assets/` shown at the top of the article. |
| `reading_time` | no | Minutes. |
| `enabled` | no | `false` hides the entry. |
| `min_app_version`, `max_app_version` | no | Application version codes that may show the entry. |
| `description` | no | Accepted but not displayed; use `summary`. |

Unknown fields are rejected, so spelling mistakes are caught. Times with offsets are converted to UTC.

## Section fields

Sections are declared in any `sections.json` under `content/` (start from [`templates/sections.json`](../templates/sections.json)).

| Field | Required | Meaning |
|---|---|---|
| `id`, `title`, `collection` | yes | Identifier unique within the collection, heading, and owner. |
| `parent` | no | Parent section identifier, for nesting up to five levels. |
| `order` | no | Lower numbers come first. |
| `layout` | no | See Layouts. Default `list`. |
| `description` | no | Shown on section cards and at the top of the section. |
| `icon` | no | A built-in symbol, such as `info`, `target`, `search`, `book`, `sensor` or `camera`. |
| `custom_icon` | no | Image under `/assets/`, used instead of `icon`. |
| `banner` | no | Image under `/assets/`. |
| `badge` | no | Short label such as `New`. |
| `featured` | no | Listed first and marked "Featured". |
| `default_expanded` | no | Starts open inside an `accordion` parent. |
| `show_when_empty` | no | Keeps a section with no visible articles on screen. Otherwise it is hidden. |
| `enabled`, `published_at`, `expires_at`, `min_app_version`, `max_app_version` | no | As for articles. |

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

## Collection fields

Collections are declared in `content/collections.json` (copy an entry from [`templates/collections.json`](../templates/collections.json)). The header opens `news` and `knowledgebase`. Any other collection with published articles appears under **More collections** in the Knowledge Base.

| Field | Required | Meaning |
|---|---|---|
| `id`, `title` | yes | Identifier and heading. |
| `layout` | no | Arrangement of the collection's first page. |
| `description` | no | Shown under the title. |
| `order` | no | Order under More collections. |
| `icon` | no | Built-in symbol shown under More collections. |
| `show_search` | no | Default `true`. |
| `show_unread_count` | no | Shows unread markers and "Mark all as read". News always does. |
| `enabled`, `published_at`, `expires_at`, `min_app_version`, `max_app_version` | no | As for articles. |

## Layouts

| Layout | Presentation |
|---|---|
| `list` | Section rows, then article cards. Also used for unknown values. |
| `compact` | Section rows, then titles only. |
| `cards` | Section cards with descriptions and banners, then article cards with thumbnails. |
| `grid` | Two columns; one column on narrow screens or with large text. |
| `timeline` | Child sections become filter chips; every article below is listed newest first, pinned first. |
| `accordion` | Child sections expand in place. |
| `featured` | Featured sections and featured or pinned articles first, then the rest. |
| `faq` | Each article title is a question that expands to show its body. |

## Announcements

An unread `news` article with priority `important`, `warning` or `critical` also appears as a notice on the application's home screen, most urgent first. Readers can open or dismiss it; a dismissal lasts until you increase the article's `revision`. Use `expires_at` so that notices do not linger. These are not system notifications, and delivery depends on the device having refreshed content.

## Markdown

Raw HTML, scripts and styles are ignored. Images must be local, and web links must use `https`. The first heading is hidden in the reader when it matches the title. An article with three or more `##` or `###` headings gets a collapsible contents list automatically.

### Headings, emphasis and rules

```markdown
## A section

### A subsection

Text with **bold**, *italic*, ~~struck~~ and `inline code`.

---
```

### Lists, nested lists and checklists

```markdown
1. First
   - A detail
     - A finer detail
2. Second

- [x] Done
- [ ] Not done
```

### Tables

```markdown
| Sensor | Unit | Axes |
|:---|:---:|---:|
| Magnetometer | µT | 3 |
```

Wide tables scroll sideways.

### Quotations and code

````markdown
> A quotation.

```
A fenced code block.
```
````

### Links

```markdown
[Another article](article:eq-emf)
[A heading on this page](#reading-the-axes)
[A website](https://example.org/)
A bare address such as https://example.org/ also works.
```

Heading anchors are the heading text in lower case with punctuation removed and spaces replaced by hyphens. A repeated heading gets `-1`, `-2` and so on. Published articles may not link to drafts or archived articles. A link to a scheduled or expiring article produces a validation warning, and readers see "not available" while it is hidden.

### Callouts

```markdown
> [!NOTE]
> Also available: TIP, IMPORTANT, WARNING and CAUTION.
```

### Images and captions

```markdown
![Describe the image for screen readers](/assets/diagrams/measurement-axes.png "Optional caption shown below")
```

PNG, JPEG, WebP and GIF are accepted, up to 8 MiB and 40 million pixels. Animated GIF and WebP images play unless the reader has turned on Reduced Motion. Readers can open any image full screen, pinch or use buttons to zoom. Always write meaningful alternative text.

### Footnotes

```markdown
A claim that needs a source.[^source]

[^source]: Where it came from.
```

## Extended blocks

Each is a quotation whose first line names the block, so other Markdown viewers still show readable text. Misspelt names are rejected.

### Expandable content

A title is required. The content starts closed.

```markdown
> [!DETAILS] Why baselines drift
> Temperature and nearby equipment change a reading over time.
>
> A second paragraph.
```

### Step-by-step instructions

```markdown
> [!STEPS] Before recording
> 1. Place the device on a stable surface.
> 2. Keep radios and magnets away.
> 3. Start calibration.
```

### Image gallery

At least two images, shown in one sideways row.

```markdown
> [!GALLERY] Reading the axes
> ![First illustration](/assets/diagrams/measurement-axes.png)
> ![Second illustration](/assets/diagrams/measurement-axes.png)
```

### Feature card

```markdown
> [!FEATURE] Offline reading
> Downloaded articles open without a network connection.
```

### Video link card

Exactly one `https` link. Nothing is embedded; the video opens in the reader's browser.

```markdown
> [!VIDEO] Calibration walkthrough
> [Watch the video](https://example.org/video)
```

### Status and version badges

```markdown
ANØMALY Link `status:Planned`, introduced in `version:1.0.0`.
```

## Sharing

Each published article has a web page at `https://procoder-uk.github.io/ANOMALY-Texts/articles/<id>/`, which the application's **Share** button sends. The page offers **Open in the ANØMALY app** (`anomaly://article/<id>`). The address stays the same across revisions and disappears when the article is withdrawn.

## Limits

| Item | Limit |
|---|---|
| Article body | 256 KiB |
| Manifest | 1 MiB, 2000 entries of each kind |
| Image | 8 MiB, 40 million pixels |
| Whole revision | 64 MiB |
| Section depth | 5 |
