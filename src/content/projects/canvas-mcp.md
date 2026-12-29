---
title: 'Canvas MCP'
description: 'A unified MCP server combining 15 open-source Canvas LMS integrations, with student tools enabled by default and instructor or admin tools available as opt-ins.'
tags: ['TypeScript', 'MCP', 'Canvas LMS', 'Node.js']
category: 'personal'
source: 'https://github.com/semyonfox/canvas-mcp'
live: 'https://canvas-mcp.semyon.ie'
order: 9
---

I built this as a single TypeScript MCP server that brings together fifteen open-source Canvas LMS integrations into one maintainable interface for the Canvas REST API.

It runs on your own computer, talks only to your college's Canvas and is read-only unless you turn on writes. It is unofficial, and some colleges restrict personal access tokens, so check the policy first.

## Install

You need Node.js 22 or newer and a Canvas access token, from Account, Settings, New Access Token. For Claude Code:

```sh
claude mcp add canvas \
  -e CANVAS_API_TOKEN=your-token \
  -e CANVAS_DOMAIN=your-school.instructure.com \
  -- npx -y @semyonfox/canvas-mcp
```

The [quick start](https://github.com/semyonfox/canvas-mcp#quick-start) has the same setup for Claude Desktop and Codex.
