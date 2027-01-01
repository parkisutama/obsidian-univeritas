---
title: Security Policy
created: 2027-01-01T19:00:00+07:00
tags: [unitie, security]
status: active
authority: policy
owner: Parkis Utama
---

# Security Policy

## Supported versions

Only the latest release receives security fixes.

## Reporting a vulnerability

Do not open a public issue for a suspected vulnerability.
Use [GitHub private vulnerability reporting](https://github.com/parkisutama/obsidian-unitie/security/advisories/new) once the standalone repository is available.
For a copy still hosted in the shared workspace, contact the maintainer privately before sending sensitive details.

Include the affected version, the conditions that reproduce the problem, its impact, and any mitigation you know of.
This is a personal project maintained in spare time; reports are read and answered on a best-effort basis, with no guaranteed response time.

## Scope

The plugin runs inside Obsidian and reads and writes notes in your vault.
Reports are in scope when note content, file names, or settings data can make the plugin write outside the vault, run code, corrupt notes, or send data anywhere.
Problems in Obsidian itself or in another plugin belong to their own projects.
