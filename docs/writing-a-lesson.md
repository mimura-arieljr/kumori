# Writing a lesson

Each lesson is one YAML file in `site/src/content/lessons/`. The file name must match the lesson's `slug`. The build fails if a lesson breaks any rule below, so you find out before anything ships.

## Shape

- `slug`, `title`, `intro`, `pillar` (Well-Architected pillar), `lastChecked` (`YYYY-MM-DD`).
- `sources`: every AWS page the lesson relies on, as `{ id, title, url }`.
- `diagram`:
  - `zones`: groups such as Availability Zones, placed on a grid with `area: { col, row, cols, rows }`.
  - `nodes`: services, with `icon` (one of the names in `site/src/assets/aws-icons/index.ts`) and `position: { col, row }`. Set `defaultState: hidden` for a node that only appears later.
  - `edges`: `{ id, from, to }` between nodes.
- `steps`: the main story. Each step has `id`, `title`, `body`, and optionally:
  - `highlight`: edge ids drawn as the active path.
  - `state`: node or zone ids mapped to `normal`, `down`, `degraded`, `promoting`, `new` or `hidden`.
  - `numbers`: `{ label, value, kind, source? }`.
  - `sourceRefs`: source ids for the claims in `body`.
- `scenarios`: "break it" branches, `{ id, label, steps }`. They start from the healthy system.
- `closing`: the "what would you change?" question shown on the last main step.

## Number labels

| kind | Use it when | Needs a source |
|---|---|---|
| `docs` | The value comes from an AWS page | Yes |
| `illustrative` | The value is an example to make the point | No |
| `measured` | We measured it in a lab | Describe the lab in the body |

## Sourcing rules

1. Look every AWS fact up first with the AWS MCP Server (`search_documentation`, `read_documentation`) and the matching AWS skill.
2. If a fact cannot be confirmed in an AWS source, label it `illustrative` or leave it out.
3. Explain in your own words and link the page. Never copy AWS text.
4. Update `lastChecked` whenever you re-check the sources.
5. No em dashes anywhere (the build rejects them).
