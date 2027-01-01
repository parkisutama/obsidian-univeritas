import type { Dictionary } from "./Model";
import { effectiveSchema } from "./Schema";

export interface DocumentationPage {
  readonly filename: string;
  readonly markdown: string;
}

function text(value: string): string {
  return value.replace(/[\r\n]+/g, " ").replace(/[\\`*_[\]<>|]/g, "\\$&");
}

function filename(kind: string, id: string): string {
  return `${kind}-${Array.from(id, (character) => character.codePointAt(0)!.toString(16)).join("-")}.md`;
}

function link(file: string, label: string): string {
  return `[${text(label)}](${file})`;
}

export function generateMarkdown(dictionary: Dictionary): DocumentationPage[] {
  const schemaByObject = dictionary.objects.map((object) => ({
    object,
    refs: new Set(effectiveSchema(dictionary, object).map((usage) => usage.ref)),
  }));
  const objects = schemaByObject.map(({ object, refs }) => ({
    filename: filename("object", object.id),
    markdown: [`# ${text(object.name)}`, object.description, object.guidance, "## Properties",
      ...dictionary.properties.filter((property) => refs.has(property.id)).map((property) =>
        `- ${link(filename("property", property.id), property.label)}`)].filter(Boolean).join("\n\n") + "\n",
  }));
  const properties = dictionary.properties.map((property) => ({
    filename: filename("property", property.id),
    markdown: [
      `# ${text(property.label)}`, `Key: ${text(property.key)}`, property.description, property.guidance,
      ...(property.options.length ? [
        "## Options",
        ["| Value | Label | Description |", "| --- | --- | --- |",
          ...property.options.map((option) => `| ${text(option.value)} | ${text(option.label ?? "")} | ${text(option.description ?? "")} |`)].join("\n"),
        ...property.options.filter((option) => option.guidance).map((option) => `### ${text(option.label || option.value)}\n\n${option.guidance}`),
      ] : []),
      "## Used by",
      ...schemaByObject.filter(({ refs }) => refs.has(property.id)).map(({ object }) =>
        `- ${link(filename("object", object.id), object.name)}`),
    ].filter(Boolean).join("\n\n") + "\n",
  }));
  const index = [
    "# Unitie dictionary", "## Objects",
    ...dictionary.objects.map((object, index) => `- ${link(objects[index].filename, object.name)}`),
    "## Properties",
    ...dictionary.properties.map((property, index) => `- ${link(properties[index].filename, property.label)}`),
  ].join("\n\n") + "\n";
  return [{ filename: "Unitie Index.md", markdown: index }, ...objects, ...properties];
}
