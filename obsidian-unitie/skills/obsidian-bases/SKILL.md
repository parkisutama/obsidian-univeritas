---
name: obsidian-bases
description: "Use when creating or editing .base files (Obsidian Bases) — database-like views of notes with filters, formulas, and summaries."
---

# Obsidian Bases Skill

Sourced from [kepano/obsidian-skills](https://github.com/kepano/obsidian-skills)/skills/obsidian-bases, unchanged (Bases are structured YAML, not prose Markdown, so the vault's plain-Markdown convention doesn't apply here).

## Workflow

1. **Create the file**: Create a `.base` file in the vault with valid YAML content
2. **Define scope**: Add `filters` to select which notes appear (by tag, folder, property, or date)
3. **Add formulas** (optional): Define computed properties in the `formulas` section
4. **Configure views**: Add one or more views (`table`, `cards`, `list`, or `map`) with `order` specifying which properties to display
5. **Validate**: Verify the file is valid YAML with no syntax errors. Check that all referenced properties and formulas exist. Common issues: unquoted strings containing special YAML characters, mismatched quotes in formula expressions, referencing `formula.X` without defining `X` in `formulas`
6. **Test in Obsidian**: Open the `.base` file in Obsidian to confirm the view renders correctly. If it shows a YAML error, check quoting rules below

## Schema

```yaml
filters:
  and:
    - 'status == "active"'
    - not:
        - 'file.hasTag("archived")'

formulas:
  formula_name: 'expression'

properties:
  property_name:
    displayName: "Display Name"
  formula.formula_name:
    displayName: "Formula Display Name"

summaries:
  custom_summary_name: 'values.mean().round(3)'

views:
  - type: table | cards | list | map
    name: "View Name"
    limit: 10
    groupBy:
      property: property_name
      direction: ASC | DESC
    filters:
      and:
        - 'status == "active"'
    order:
      - file.name
      - property_name
      - formula.formula_name
    summaries:
      property_name: Average
```

## Filter operators

`==`, `!=`, `>`, `<`, `>=`, `<=`, `&&`, `||`, `!`. Filters can nest via `and`/`or`/`not` blocks (each with exactly one key).

## Property types

1. **Note properties** (frontmatter): `note.author` or just `author`
2. **File properties**: `file.name`, `file.basename`, `file.path`, `file.folder`, `file.ext`, `file.size`, `file.ctime`, `file.mtime`, `file.tags`, `file.links`, `file.backlinks`, `file.embeds`, `file.properties`
3. **Formula properties**: `formula.my_formula`

`this` refers to: the base file itself (main content area), the embedding file (when embedded), or the active file (in sidebar).

## Key functions

`date(string)`, `now()`, `today()`, `if(condition, trueResult, falseResult?)`, `duration(string)`, `file(path)`, `link(path, display?)`.

**Duration type**: subtracting two dates yields a Duration, not a number — access `.days`/`.hours`/`.minutes`/`.seconds`/`.milliseconds` before applying `.round()`/`.floor()`/`.ceil()`.
```yaml
"(date(due_date) - today()).days"              # correct
"(date(due_date) - today()).days.round(0)"      # correct
# "((date(due) - today()) / 86400000).round(0)" # WRONG
```

## View types

`table` (with `summaries`), `cards` (gallery-style), `list` (simple), `map` (needs lat/lng + Maps community plugin).

## Default summary formulas

`Average`, `Min`, `Max`, `Sum`, `Range`, `Median`, `Stddev` (Number); `Earliest`, `Latest`, `Range` (Date); `Checked`, `Unchecked` (Boolean); `Empty`, `Filled`, `Unique` (Any).

## Embedding a Base in Markdown

```markdown
![[MyBase.base]]
![[MyBase.base#View Name]]
```

## YAML quoting rules

- Single quotes for formulas containing double quotes: `'if(done, "Yes", "No")'`
- Double quotes for simple strings: `"My View Name"`
- Strings with `:{}[],&*#?|-<>=!%@`` `` must be quoted
- Guard formulas against missing properties: `'if(due_date, (date(due_date) - today()).days, "")'`
- Every `formula.X` referenced in `order`/`properties` must have a matching entry under `formulas`

## Example: Task Tracker Base

```yaml
filters:
  and:
    - file.hasTag("task")
    - 'file.ext == "md"'

formulas:
  days_until_due: 'if(due, (date(due) - today()).days, "")'
  is_overdue: 'if(due, date(due) < today() && status != "done", false)'
  priority_label: 'if(priority == 1, "🔴 High", if(priority == 2, "🟡 Medium", "🟢 Low"))'

views:
  - type: table
    name: "Active Tasks"
    filters:
      and:
        - 'status != "done"'
    order:
      - file.name
      - status
      - formula.priority_label
      - due
      - formula.days_until_due
    groupBy:
      property: status
      direction: ASC
```

## References

- [Bases Syntax](https://help.obsidian.md/bases/syntax)
- [Functions](https://help.obsidian.md/bases/functions)
- [Views](https://help.obsidian.md/bases/views)
- [Formulas](https://help.obsidian.md/formulas)
- Source: [kepano/obsidian-skills](https://github.com/kepano/obsidian-skills)/skills/obsidian-bases
