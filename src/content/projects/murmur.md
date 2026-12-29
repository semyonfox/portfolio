---
title: 'Murmur'
description: 'A dictation app for Android with a voice bubble that sits beside your usual keyboard.'
tags: ['Kotlin', 'Jetpack Compose', 'Whisper', 'Android']
category: 'personal'
source: 'https://github.com/semyonfox/murmur'
live: 'https://murmur.semyon.ie'
downloads:
  - label: 'Android APK, on the latest release page'
    url: 'https://github.com/semyonfox/murmur/releases/latest'
order: 8
---

On Android 13 and newer, Murmur puts a small voice bubble beside your usual keyboard. Tap it to record, tap again to transcribe, and the text goes in at the cursor. It can use the phone's own speech service, a Whisper or Parakeet model that runs on the phone, or a speech API with your own key.

It can also record a lecture or import audio and transcribe it. An early Linux desktop app, adapted from [Handy](https://github.com/cjpais/Handy) by CJ Pais, is in the same repository.

## Install

1. Open the [latest release](https://github.com/semyonfox/murmur/releases/latest) on your phone and download the APK.
2. Open the file and let Android install it.
3. In Murmur, allow the microphone and pick how speech is recognised in Settings.
4. Tap **Enable voice bubble** and follow the steps.

If Android blocks the accessibility switch, open Murmur in Android's app settings, tap the three-dot menu and choose **Allow restricted settings**. The [Android guide](https://github.com/semyonfox/murmur/blob/main/apps/android/README.md) has the details.
