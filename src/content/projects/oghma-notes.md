---
title: 'OghmaNotes'
description: 'A CT216 capstone learning platform with Markdown notes, grounded chat, Canvas LMS imports, spaced-repetition quizzes, and semantic search.'
tags:
  ['Next.js', 'React 19', 'PostgreSQL', 'Qdrant', 'Redis', 'BullMQ', 'Docker']
category: 'academic'
image: '../../assets/projects/oghma-notes.webp'
featured: true
source: 'https://github.com/semyonfox/oghma'
downloads:
  - label: 'Android alpha 0.1.4 APK'
    url: 'https://github.com/semyonfox/oghma/releases/download/android-alpha-v0.1.4/oghmanotes-alpha.apk'
order: 5
---

Three of us built OghmaNotes over seven months for our CT216 Software Engineering capstone. Samuel Regan wrote the original RAG pipeline, which handled text extraction, chunking, embeddings and retrieval.

It is in closed beta at [oghmanotes.ie](https://oghmanotes.ie) and has not had a public launch.

The Android alpha can save selected notes for offline reading. Offline editing and PDF downloads are not in that build.

## Core Features

- **Notes:** Markdown editing with autosave and a drag-and-drop folder hierarchy
- **PDFs:** Upload and asynchronous text-extraction pipeline with live job status, retries and cancellation
- **Grounded chat:** Answers drawn from notes and PDFs, with source citations
- **Search:** Embeddings stored in Qdrant for semantic retrieval
- **Study tools:** Quiz generation and FSRS spaced repetition for flashcards
- **Canvas LMS:** Assignment imports and calendar synchronisation

## Architecture

- **Application:** Next.js and React frontend with a Milkdown editor and Next.js API routes
- **Data:** PostgreSQL for relational data and Qdrant for vector retrieval, plus Redis and BullMQ for background imports
- **AI:** Chat and embedding models called through an OpenAI-compatible API
- **Hosting:** Originally deployed on AWS using S3, RDS, ElastiCache, and Fargate, now self-hosted in Docker with Cloudflare R2 for uploaded files
