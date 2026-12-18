# Writing a lesson

Each lesson is one YAML file in `site/src/content/lessons/`. The file name must match the lesson's `slug`. The build fails if a lesson breaks any rule below, so you find out before anything ships. This includes the sourcing rules: every source is an AWS page, every shared source is cited by at least one lesson, Fix it steps have the Fix tag, a title starting "Fix it: " and Well-Architected best practice links, and `lastChecked` is not in the future.

## Shape

- `slug`, `title`, `intro`, `pillar` (Well-Architected pillar; required for a course lesson, left out for a part of a real-world system), `lastChecked` (`YYYY-MM-DD`; the footer's "as of" month is the newest one across lessons).
- Sources are not listed in the lesson. Every AWS page any lesson relies on lives once in `site/src/content/sources.yaml`, as `<id>: { guide, title, url, service? }`. `guide` is the guide or site ("RDS User Guide"), `title` the page title in it. `service` is the icon name of the service the page covers (it sets the dot color under the lesson); leave it out for general guidance such as the Builders' Library or Well-Architected. A lesson cites ids in `sourceRefs`, `numbers[].source` and `fix` rows; its source list (and the numbers shown under the lesson) is built from first use, main track first, then each scenario. Reuse an existing id when another lesson already cites the same page.
- `metrics` (optional): the status line above the diagram, as `{ id, label, short? }`. `short` is the name shown in the line (the full `label` is read to screen readers). When set, every step in every track must give each one a value.
- `cover` (optional): the main step id drawn as the lesson's thumbnail on the home page. Default: the first step.
- `diagram` (coordinates are in a fixed 960 x 540 canvas):
  - `frames`: boxes drawn behind the nodes, `{ id, kind, label, rect: { x, y, w, h } }`. `kind` is `region`, `zone` (Availability Zone), `vpc`, `public-subnet`, `private-subnet` or `group` (such as an Auto Scaling group). Public and private subnets are drawn differently (accent tint and solid line, or neutral tint and dashed line); a subnet sits in one Availability Zone, so a band labelled "one per Availability Zone" can stand for several. Each kind except `group` has a glossary entry in `services.yaml` for its info popup. A group can have an `icon`, a `labelAt: { x, y }` and a `role`.
  - `nodes`: services, with `icon` (one of the names in `site/src/assets/aws-icons/index.ts`), `at: { x, y }` (the icon's centre) and `role` (one sentence: what this part does in this lesson). Set `defaultState: hidden` for a node that only appears later. Optional `badgeSide: left | right | below` moves its badge when it would cover another node (default: right, or left near the right edge).
  - `edges`: `{ id, from, to }` between nodes. Optional `style: sync` (a dashed line with no moving requests, such as database replication; default `flow`) and `bend: above | below` to curve around other nodes.
- `steps`: the main story. Each step has `id`, `title`, `body`, and optionally:
  - `tag`: `{ label, tone }`. On a main step its label is the eyebrow above the title; in a scenario the scenario's label is. The tone colours the timeline. Tones: `info`, `good`, `warn`, `bad`.
  - `keyIdea`: the one sentence to remember, as `{ text, emphasis }`. `emphasis` is the phrase to stress, copied from `text`; it must appear there exactly once.
  - `changes`: what changed in this step, one row each, as `{ sym, label, status, tone }`:
    - `sym`: `"+"` added, `"-"` removed, `"~"` changed. Quote it: a bare `~` is YAML for null.
    - `label`: the thing, at most 28 characters (aim for fewer, so it fits one line on a phone).
    - `status`: what happened to it, at most 16 characters, e.g. `removed`, `kept, for now`.
    - `tone`: `good`, `warn`, `bad` or `neutral`. Colours the symbol and the status.
  - `badges`: node ids mapped to `{ text, tone? }`, small labels drawn beside the node.
  - `metrics`: metric ids mapped to `{ value, tone? }`. These values are illustrative.
  - `highlight`: edge ids drawn as the active path.
  - `state`: node or frame ids mapped to `normal`, `down`, `degraded`, `promoting`, `new` or `hidden`. Line (edge) ids take only `normal` or `hidden`, for a line that goes away when the design changes. State does not carry over: set it on every step that needs it.
  - `numbers`: `{ label, value, kind, source? }`.
  - `sourceRefs`: source ids for the claims in `body`. They are listed under the lesson, by step. A `numbers` entry's `source` must also be in its step's `sourceRefs`.
  - `tradeoff`: "why this and not that", as `{ question, options }`, with 2 or 3 options `{ name, pro, con, chosen? }` and exactly one `chosen: true`. Shown in the step card after the change list. Its claims follow the sourcing rules like `body`: back them with the step's `sourceRefs`.
  - `fix`: only on a scenario's last step. Three rows, `detect`, `recover` and `prevent`, each `{ text, source }`: one sentence and the Well-Architected best practice behind it. Each row's `source` must also be in the step's `sourceRefs`.
- `scenarios`: "break it" branches, `{ id, label, steps }`. They start from the healthy system. The id `main` is reserved. Each scenario ends with a "Fix it" step that has `fix` (tag `{ label: Fix, tone: good }`, title starting "Fix it: ").
- `closing`: the "what would you change?" question shown on the last main step.

All ids (nodes, edges, frames, scenarios, sources, metrics) must be unique within their kind.

## Source link check

Every Monday morning (Sydney) a GitHub Actions job (`.github/workflows/links.yml`) opens every source URL (from `sources.yaml`, through the lessons) and service URL and fails if one no longer loads. Run it yourself with `npm run test:links` in `site/`, or from the Actions tab (Run workflow). A failure lists each broken URL with its status: find the page's new address on the AWS docs site, update the URL in `sources.yaml` (once, for every lesson), and check the facts it backs still hold. A Well-Architected practice page can also fail as "renumbered": the URL still loads but lands on the framework home, or its title no longer matches the source's `title`, because that practice was renumbered, removed or its id reused for another practice. Find the practice's current id in the framework and update the source.

## Diagram layout checks

The build also checks the diagram layout (`site/src/lib/diagram-lint.ts`). Each part's tile is a 60 x 60 square centred on its `at` point. The build fails when:

- a tile or frame goes past the 960 x 540 canvas;
- two tiles overlap;
- a tile crosses a frame's border (touching it is fine);
- two frames partly overlap (nesting is fine, and an Auto Scaling group may span zones);
- a line passes under a tile that is not one of its two ends.

Hidden nodes count, since they appear later. The error names the parts, so you know what to move. `KNOWN_ISSUES` in the same file lists issues accepted for now; the build fails if one of them stops happening, so the list only shrinks.

## Adding a course

A course is a section in `site/src/content/course.yaml`, with a `title`, an `icon` and either its `lessons` or its `systems`.

The Real-world systems course holds `systems`: `{ slug, title, blurb, parts }`, where `parts` is a list of `{ slug, title, blurb }` in order. Each part is an ordinary lesson file without a `pillar`; its page shows the system and "Part N of M" instead. A part without a file shows as "soon". Lessons and systems share one numbering on the home page; parts are numbered within their system. The icon shows beside the course name in the sidebar. It must be one of the names in `site/src/components/player/CourseIcon.tsx`; to add one, draw a simple 24 x 24 line icon there (paths only, no fill), not an AWS service icon.

## Adding a service

A diagram part needs an icon and a short description. To add one:

1. Put the official icon from the AWS Architecture Icons package in `site/src/assets/aws-icons/<name>.svg`, and note its package path in the comment at the top of `index.ts`.
2. Add `<name>` to `ICON_NAMES` in `site/src/assets/aws-icons/index.ts`. The file is found by its name.
3. Add a `<name>` entry to `site/src/content/services.yaml` with `name`, `kind`, `what`, `url`, `lastChecked` and `category` (its AWS Architecture Icons category, such as `networking`). A new category also needs its colour in `site/src/components/player/sources-by-step.css` and a place in `CATEGORIES` in `site/src/lib/services.ts`; a test checks the two match.

A part that is not an AWS service (people, another company) uses a general icon from the package's `Resource-Icons/Res_General-Icons/Res_48_Light/` folder. List it in `GENERAL_ICONS` in `index.ts` as well: its `services.yaml` entry then needs no `url` or `category`, and dark mode lightens its dark lines.

## Number labels

| kind | Use it when | Needs a source |
|---|---|---|
| `docs` | The value comes from an AWS page | Yes |
| `illustrative` | The value is an example to make the point | No |
| `measured` | We measured it in a lab | Describe the lab in the body |

## Sourcing rules

1. Look every AWS fact up first with the AWS MCP Server (`search_documentation`, `read_documentation`) and the matching AWS skill.
2. If a fact cannot be confirmed in an AWS source, label it `illustrative` or leave it out. Tags, key ideas, changes and badges restate the step's body; they add no new AWS claims.
3. Explain in your own words and link the page. Never copy AWS text.
4. Prefer AWS documentation. Cite an AWS blog post only when no docs page covers the fact, with `guide: "AWS blog: <blog name>"` (the build checks the label).
5. A `fix` row's source is the best practice's page in the Well-Architected Framework (`https://docs.aws.amazon.com/wellarchitected/latest/framework/<id>.html`, any part of the framework: `ops`, `sec`, `rel`, `perf`, `cost`, `sus` or `fnd`; guide named for its pillar, such as "Well-Architected Security Pillar"; title as the page heading). Read the page first: the framework is revised from time to time and practices get new ids. If the sentence relies on a service detail, cite that service page in `sourceRefs` too.
6. Update `lastChecked` whenever you re-check the sources.
7. No em dashes anywhere (the build rejects them).
