---
id: content-delivery
title: How Articles Reach Your Device
summary: How News and Knowledge Base articles are downloaded, checked and kept for offline reading.
collection: knowledgebase
section: getting-started
author: ANØMALY
source: ANØMALY Documentation
status: published
revision: 1
published_at: "2026-12-01T18:09:56Z"
order: 20
reading_time: 2
tags: [offline, refresh, content]
related: [ann-1]
---

# How Articles Reach Your Device

Articles in News & Updates and the Knowledge Base are published separately from the application, so they can change without an application update.

![Illustration of an article document, a web server and a phone joined by arrows](/assets/diagrams/content-delivery.png "Illustration only: article files travel from the publisher through the web to your device.")

## From publication to your screen

> [!STEPS]
> 1. An article is written and automatically checked.
> 2. It is published to the project's public GitHub Pages site.
> 3. The application downloads the files and compares each with its published SHA-256 checksum.
> 4. Only a complete, matching set replaces the saved copy. Otherwise the previous copy stays.

> [!NOTE]
> Downloading articles does not upload investigation data. Saved articles and their images remain readable without a network connection.

## Reading tools

| Tool | What it does |
|:---|:---|
| Search | Finds words in titles, summaries and article text |
| Star | Saves an article under **Saved** |
| Reading history | Lists the articles opened on this device |
| Share | Sends a link to the article's web page |

## Refreshing

> [!TIP]
> Pull down on a list, or tap **Refresh**, to check for new articles.

> [!DETAILS] Automatic refresh
> While **Auto-refresh online** in News & Updates is on, the application also checks when you use it and periodically in the background. Android decides the exact background timing.

Read [Privacy-First Local Investigation Architecture](article:ann-1) for what stays on your device.
