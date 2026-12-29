---
title: 'Franken'
description: "An Android browser on Firefox's engine, with uBlock Origin built in and a toolbar you can rearrange."
tags: ['Kotlin', 'Jetpack Compose', 'GeckoView', 'Android']
category: 'personal'
source: 'https://github.com/semyonfox/franken'
order: 9
---

Franken blocks ads from the first page, because pages wait until uBlock Origin is filtering. Each tab group keeps its own cookies and logins, the bar sits at the top or bottom with the buttons you choose, and PDFs, scans and images can be edited on the phone. There is no telemetry.

The design starts from the "Frankenbrowser" in Juxtopposed's video [I Tested Every Mobile Browser to Find the BEST UI](https://www.youtube.com/watch?v=FRqL5bRGd8o), which takes the best idea from each browser it reviews.

It is in active development and has mostly been tested on emulators, so expect rough edges on a real phone.

## Install

There is no download yet, so you build it yourself. You need JDK 17 or newer, the Android SDK with platform 37.2, and a phone on Android 8 or newer:

```sh
git clone https://github.com/semyonfox/franken.git
cd franken/android
./tools/prepare-ublock.sh
./gradlew :app:assembleRelease -Pabi=arm64-v8a
```

The APK ends up in `app/build/outputs/apk/release/`, signed with your own debug key. Copy it to your phone and open it to install. The [README](https://github.com/semyonfox/franken#building) also covers the emulator.
