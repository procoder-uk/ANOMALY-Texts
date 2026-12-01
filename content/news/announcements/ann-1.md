---
id: ann-1
title: "Privacy-First Local Investigation Architecture"
summary: "What stays on your device, and what the application downloads."
collection: news
section: announcements
status: published
revision: 3
published_at: "2026-11-25T12:00:00Z"
source: "Privacy Engineering"
updated_at: "2026-12-01T17:23:06Z"
---

# Privacy-First Local Investigation Architecture

Investigations, sensor measurements, calibration profiles and evidence recordings are stored on your device. ANØMALY works without an account.

## What leaves your device

The application does not upload your investigation data. A file leaves the application only when you export it and choose where to save it, or when you share it yourself. Android backup of the application's data is turned off.

## What the application downloads

News and Knowledge Base content is downloaded over HTTPS from this project's public GitHub Pages site, `procoder-uk.github.io`: a content list, article text and article images. These requests only retrieve files and carry no investigation data. As with any website visit, GitHub receives your IP address and ordinary request details.

The application checks for new content when you use it and periodically in the background while **Auto-refresh online** is on, in News & Updates. When it is off, content is downloaded only when you ask it to refresh. Downloaded content stays readable offline.

## Reading activity

Bookmarks, read state, reading history and reading position are kept on your device.

## Not available in this version

- ANØMALY Link `status:Planned` does not connect to other devices.
- Cloud backup to Google Drive is not connected, so nothing is uploaded to it.

> [!NOTE]
> Links to other websites, including video links, open in your browser, where that site's own privacy terms apply.
