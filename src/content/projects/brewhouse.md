---
title: 'Brewhouse'
description: 'Irish brewing for Minecraft with vanilla tools: stout, poitín and whiskey aged in a barrel.'
tags: ['Java', 'Fabric', 'Minecraft']
category: 'personal'
source: 'https://github.com/semyonfox/brewhouse'
order: 10
---

Brewhouse adds Irish drinks to Minecraft 26.3 without any new blocks or items. The drinks are potions, the still is the brewing stand and the cask is the barrel.

Wheat turns a water bottle into wash. Cocoa beans turn wash into stout, or a copper ingot distils it into poitín. Leave poitín in a barrel for three in-game days and it becomes whiskey. It only ages while that part of the world is loaded.

## Install

There is no download yet, so you build the mod yourself with JDK 25 or newer:

```sh
git clone https://github.com/semyonfox/brewhouse.git
cd brewhouse
./gradlew build
```

The mod file lands in `build/libs/`. Put it in the `mods` folder of a Minecraft 26.3 install that has Fabric Loader and Fabric API. The [README](https://github.com/semyonfox/brewhouse#how-to-brew) has every recipe.
