---
title: 'Fox Focus'
description: 'A self-hosted task and calendar app with local planning, reminders and Google Tasks updates.'
tags: ['TypeScript', 'SQLite', 'Google Tasks']
category: 'personal'
source: 'https://github.com/semyonfox/fox-focus'
order: 13
---

Fox Focus combines tasks and calendar context in one planning view. Google Tasks owns the connected task content, and approved actions can create tasks or update their status. The app has conflict checks and recovery for interrupted updates.

It runs as a personal deployment, not a multi-user service. Microsoft integrations are unconfigured or read-only.

## Install

There is no shared app to sign up for. You run your own copy with Docker, and it starts empty with no accounts connected:

```sh
git clone https://github.com/semyonfox/fox-focus.git
cd fox-focus
docker build -t fox-focus .
docker volume create fox-focus-data
docker run --detach --name fox-focus \
  --publish 127.0.0.1:8789:8789 \
  --volume fox-focus-data:/data \
  fox-focus
docker exec fox-focus cat /data/workspace-password
```

Open `http://localhost:8789` and sign in as `fox` with the password it prints. The [README](https://github.com/semyonfox/fox-focus#run-locally) has the rest.
