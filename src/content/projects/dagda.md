---
title: 'Dagda'
description: 'A Go CLI that shows what your AI coding agents use and what it would cost at API list prices, from the logs already on your machine.'
tags: ['Go', 'SQLite', 'JSONL', 'CLI']
category: 'personal'
source: 'https://github.com/semyonfox/dagda'
live: 'https://dagda.semyon.ie'
downloads:
  - label: 'Linux x64'
    url: 'https://github.com/semyonfox/dagda/releases/latest/download/dagda_linux_amd64.tar.gz'
  - label: 'Linux ARM'
    url: 'https://github.com/semyonfox/dagda/releases/latest/download/dagda_linux_arm64.tar.gz'
  - label: 'macOS Apple silicon'
    url: 'https://github.com/semyonfox/dagda/releases/latest/download/dagda_darwin_arm64.tar.gz'
  - label: 'macOS Intel'
    url: 'https://github.com/semyonfox/dagda/releases/latest/download/dagda_darwin_amd64.tar.gz'
  - label: 'Windows x64'
    url: 'https://github.com/semyonfox/dagda/releases/latest/download/dagda_windows_amd64.zip'
  - label: 'Windows ARM'
    url: 'https://github.com/semyonfox/dagda/releases/latest/download/dagda_windows_arm64.zip'
order: 8
---

Dagda, first called TokenTelemetry, began as Hemanth Vasi's dashboard. I rebuilt it as a standalone Go CLI that reads the logs coding agents already leave on your machine, including Claude Code, Codex, Gemini, OpenCode, Hermes and Pi. It separates input, output and cache usage, and applies dated model prices.

The report labels unknown prices and approximate attribution rather than filling gaps with guesses. Its dollar figure is API list value, not a provider invoice or a claim about subscription spending. Usage logs stay on your machine unless you choose to send them to a collector.

## Install

On Linux, or macOS 13 or newer:

```sh
os=$(uname -s | tr A-Z a-z)
arch=$(uname -m | sed 's/x86_64/amd64/; s/aarch64/arm64/')
curl -fsSL "https://github.com/semyonfox/dagda/releases/latest/download/dagda_${os}_${arch}.tar.gz" | tar -xz
mkdir -p ~/.local/bin
mv "dagda_${os}_${arch}/dagda" "dagda_${os}_${arch}/dagda-statusline" ~/.local/bin/
```

Then run `dagda` for the last 30 days. On Windows, download the zip above. The [README](https://github.com/semyonfox/dagda#install) covers `PATH` and installing with Go.
