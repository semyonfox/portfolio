---
title: 'Preflight'
description: 'A desktop app and command line tool that check a finished film export against a festival or lab spec, and fix what they safely can.'
tags: ['Rust', 'Tauri', 'FFmpeg']
category: 'personal'
source: 'https://github.com/semyonfox/preflight'
live: 'https://preflight.semyon.ie'
order: 9
---

Drop an export onto Preflight and it checks loudness, clipping, frame rate, colour labels, black or frozen picture and more, then shows each problem on a strip of the film. Fixes are written to a new copy, so the original is never changed. Everything runs on your own computer.

There are presets for the Galway Film Fleadh and Cork, taken from their public pages. Check them against this year's call for entries.

## Install

There is no packaged download yet, so you build it from source. It has only been tried on Linux. The command line tool needs Rust 1.88 or newer and ffmpeg 6.1 or newer:

```sh
git clone https://github.com/semyonfox/preflight.git
cd preflight
cargo build --release
./target/release/preflight check film.mov --preset festival-master
```

The [build steps](https://github.com/semyonfox/preflight#build) cover the desktop app, which also needs Rust 1.94 and Tauri.
