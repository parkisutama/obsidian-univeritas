// SPDX-License-Identifier: GPL-3.0-only
// Copyright (C) 2026 Parkis Utama

export function documentationPath(folder: string, filename: string): string {
	const segments = folder.trim().split("/");
	if (
		segments.some((part) => !part.trim() || part.startsWith(".") || /[\\:*?"<>|\r\n]/.test(part)) ||
		!filename.endsWith(".md") ||
		/[/\\:*?"<>|\r\n]/.test(filename)
	) {
		throw new Error("Use a valid vault-relative documentation folder.");
	}
	return `${segments.join("/")}/${filename}`;
}

export function outputPolicy(
	currentHash: string | null,
	knownHash: string | undefined,
): "create" | "replace" | "conflict" {
	if (currentHash === null) return "create";
	return currentHash === knownHash ? "replace" : "conflict";
}
