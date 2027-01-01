import { parseDictionary, type Dictionary } from "../../src/domain/Model";

export const work: Dictionary = parseDictionary({
  properties: [
    {
      id: "prop-name",
      key: "name",
      label: "Name",
      storage: "text",
      editor: "text",
      options: [],
    },
    {
      id: "prop-status",
      key: "status",
      label: "Status",
      storage: "text",
      editor: "select",
      options: [
        { id: "status-planned", value: "planned", label: "Planned" },
        { id: "status-active", value: "active", label: "Active" },
        { id: "status-done", value: "done", label: "Done" },
      ],
    },
    {
      id: "prop-reading-status",
      key: "reading_status",
      label: "Reading status",
      storage: "text",
      editor: "select",
      options: [
        { id: "reading-to-read", value: "to-read", label: "To read" },
        { id: "reading-reading", value: "reading", label: "Reading" },
        { id: "reading-finished", value: "finished", label: "Finished" },
      ],
    },
  ],
  base: [],
  objects: [
    {
      id: "object-project",
      name: "Project",
      marker: { key: "unitie_type", value: "project" },
      properties: [{ ref: "prop-name" }, { ref: "prop-status", defaultOption: "status-planned" }],
    },
    {
      id: "object-task",
      name: "Task",
      marker: { key: "unitie_type", value: "task" },
      properties: [{ ref: "prop-name" }, { ref: "prop-status", defaultOption: "status-planned" }],
    },
    {
      id: "object-book",
      name: "Book",
      marker: { key: "unitie_type", value: "book" },
      properties: [{ ref: "prop-name" }, { ref: "prop-reading-status", defaultOption: "reading-to-read" }],
    },
  ],
  templates: [],
});

