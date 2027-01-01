// SPDX-License-Identifier: GPL-3.0-only
// Copyright (C) 2026 Parkis Utama

/** The value, or a failed test when it is missing. */
export function must<T>(value: T | undefined, what = "value"): T {
	if (value === undefined) throw new Error(`Missing ${what}.`);
	return value;
}

/** The item at this index, or a failed test when the list has none. */
export function at<T>(list: ArrayLike<T>, index: number): T {
	return must(list[index], `item ${index} of ${list.length}`);
}
