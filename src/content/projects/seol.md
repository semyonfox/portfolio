---
title: 'Seol'
description: 'A Go service and CLI for sharing HTML reports and static sites through temporary links.'
tags: ['Go', 'SQLite', 'Docker', 'Security']
category: 'personal'
source: 'https://github.com/semyonfox/seol'
live: 'https://seol.semyon.ie/'
downloads:
  - label: 'Linux x64 CLI'
    url: 'https://github.com/semyonfox/seol/releases/latest/download/seol_linux_x64'
  - label: 'macOS Apple silicon CLI'
    url: 'https://github.com/semyonfox/seol/releases/latest/download/seol_darwin_arm64'
  - label: 'macOS Intel CLI'
    url: 'https://github.com/semyonfox/seol/releases/latest/download/seol_darwin_x64'
  - label: 'Windows x64 CLI'
    url: 'https://github.com/semyonfox/seol/releases/latest/download/seol_windows_x64.exe'
order: 12
---

Seol accepts an HTML page or a bounded ZIP archive and gives it an expiring URL. It checks archive paths and size, limits extraction, rate-limits uploads and replaces pages atomically so a revised report can keep its link.

Uploaded pages run in a restricted browser context. Seol does not run their application code on the server.

Anyone with a link can open a page. Publishing needs a token from whoever runs the server, or your own server.
