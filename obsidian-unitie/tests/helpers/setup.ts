// SPDX-License-Identifier: GPL-3.0-only
// Copyright (C) 2026 Parkis Utama

// The tests run without a DOM. Timers go through `window`, so point it at the same object that
// vitest's fake timers replace.
Object.assign(globalThis, { window: globalThis });
