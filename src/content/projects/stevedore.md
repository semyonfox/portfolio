---
title: 'Stevedore'
description: 'A job queue for the machines you own. Heavy commands wait until there is room for them.'
tags: ['Linux', 'systemd', 'SSH', 'CLI']
category: 'personal'
live: 'https://stevedore.semyon.ie'
order: 9
---

Put `stevedore run` in front of a build or test suite and it starts when the machine has enough free memory and cores. Each job is held to the limits it asked for, so one that goes over its memory is killed without touching the others.

A job can also leave for another machine if that would finish it sooner. The output, exit code and Ctrl-C work as if it ran here. Secret files such as `.env` are never copied, though that check goes by file name.

It isn't released yet, so there is nothing to download. The site has a queue you can play with.
