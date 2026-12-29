# Build with a coding agent

Paste this into Claude Code, Codex, Cursor or any coding agent.

```text
Help me build something on a real American street with OpenStreet3D.

1. Read https://openstreet3d.org/llms.txt
2. Ask me what I want to build, and which street or address to use.
3. Start from the closest example at https://openstreet3d.org/examples/ and get it running on that street.
4. Show me it working, then help me make it mine.
```

## What your agent can read

| Address | What it is |
| --- | --- |
| [llms.txt](https://openstreet3d.org/llms.txt) | Short instructions and links to everything |
| `/examples/<name>/index.js` | The full code of an example |
| `/docs/<page>.md` | Any page in these docs, as plain text |
| [/v1/index.json](https://openstreet3d.org/v1/index.json) | Where the data is |

Every docs page has a "Copy page" button, so you can hand one page to your agent.

## Things to ask for

- "Put my block in 3D and let me drive around it."
- "Run the flood example on my street, then add a rain garden."
- "Load Somerville's curb ramps and list the ones with no warning dots."
- "Save this street as a file I can open in Blender."
