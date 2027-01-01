// SPDX-License-Identifier: GPL-3.0-only
// Copyright (C) 2026 Parkis Utama

import { parseDictionary } from "../../src/domain/Model";
import { work } from "./work";

export const invalid = {
	...work,
	objects: work.objects.map((object) =>
		object.id === "object-task"
			? { ...object, properties: [...object.properties, { ref: "missing-property" }] }
			: object,
	),
};

export function assertInvalidFixture(): void {
	try {
		parseDictionary(invalid);
	} catch {
		return;
	}
	throw new Error("The broken-reference fixture was accepted.");
}

assertInvalidFixture();
