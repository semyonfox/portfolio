---
title: 'WatchDash'
description: 'A browser extension that keeps your playback speed on streaming sites, fast-forwards ads and skips intros and recaps.'
tags: ['JavaScript', 'Browser Extensions']
category: 'personal'
source: 'https://github.com/semyonfox/watch-dash'
order: 9
---

WatchDash remembers a speed for each site and puts it back when the player resets it. It plays ads at 16x with the sound off on YouTube and several streaming services, and presses the player's own skip intro, recap and next episode buttons. SponsorBlock on YouTube is there if you turn it on.

There is no WatchDash server. The only thing it can send is the optional SponsorBlock lookup, which doesn't say which video you are watching. Skips depend on each site's player, so a redesign can break them until I update it.

## Install

It isn't in a browser store, so you load it yourself. In Chrome, Brave or Edge:

1. [Get the code](https://github.com/semyonfox/watch-dash) with **Code**, then **Download ZIP**, and unzip it.
2. Open `chrome://extensions` and turn on developer mode.
3. Choose **Load unpacked** and select the folder.
