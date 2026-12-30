---
title: 'Nodget'
description: 'A command line tool that finds, checks and runs developer tools from npm, PyPI, crates.io, Go, Git and GitHub releases.'
tags: ['Rust', 'CLI', 'Security']
category: 'personal'
source: 'https://github.com/semyonfox/nodget'
live: 'https://nodget.semyon.ie'
downloads:
  - label: 'Linux, macOS and Windows, on the latest release page'
    url: 'https://github.com/semyonfox/nodget/releases/latest'
order: 9
---

Nodget, previously called GitX, is for coding agents and the people who decide what they may run. An agent checks a tool before running anything. It can say yes itself to an ordinary one, for the project it is working in. Anything odd, such as a lookalike name, a brand new package or an install script, waits for a person, who says yes once.

It is early, and commands may change before 1.0. Automated checks pass on Linux, macOS and Windows, but most hands-on use has been on Linux.

## Install

The [install guide](https://github.com/semyonfox/nodget/blob/main/docs/install.md) lists the right file for each computer and how to check it. On a Mac, download with `curl` as the guide shows, because macOS blocks the unsigned file if a browser downloads it.

To build it yourself with Rust 1.89 or newer:

```sh
git clone https://github.com/semyonfox/nodget.git
cd nodget
cargo install --path . --locked
```
