"""Generate the Lanternfall structural skeleton (map + item placement) from world-design.json."""
import json
import sys

design_path, output_path, walkthrough_path = sys.argv[1], sys.argv[2], sys.argv[3]
design = json.load(open(design_path))

def literal(value):
    return json.dumps(value, ensure_ascii=False)

lines = [
    "// GENERATED from plans/10-text-adventure/world-design.json by the M3 skeleton script.",
    "// Structure only: rooms, exits, darkness, item placement, points and light. Prose and hooks live elsewhere.",
    "// Regenerate rather than hand-edit; world.md amendments are applied in the world builder, not here.",
    "import type { Direction, ItemLocation } from '../../types.ts'",
    "",
    "export interface RoomSpec {",
    "  id: string",
    "  name: string",
    "  dark: boolean",
    "  region: string",
    "  summary: string",
    "  /** condition = puzzle id whose flag must be true for the exit to open; '' = always open */",
    "  exits: Array<{ direction: Direction; to: string; condition: string; oneWay: boolean }>",
    "}",
    "",
    "export interface ItemSpec {",
    "  id: string",
    "  name: string",
    "  location: ItemLocation",
    "  portable: boolean",
    "  treasurePoints: number",
    "  consumable: boolean",
    "  notes: string",
    "}",
    "",
    f"export const START = {literal(design['start'])}",
    f"export const TREASURE_ROOM = {literal(design['treasureRoom'])}",
    f"export const MAX_SCORE = {design['maxScore']}",
    f"export const INTRO: string[] = {literal(design['intro'])}",
    "",
    "export const ROOM_SPECS: RoomSpec[] = [",
]
for room in design['rooms']:
    lines.append("  " + literal({key: room[key] for key in ('id', 'name', 'dark', 'region', 'summary', 'exits')}) + ",")
lines += ["]", "", "export const ITEM_SPECS: ItemSpec[] = ["]
for item in design['items']:
    lines.append("  " + literal({key: item[key] for key in ('id', 'name', 'location', 'portable', 'treasurePoints', 'consumable', 'notes')}) + ",")
lines += ["]", "", "export const SCORE_EVENTS = ["]
for event in design['scoreEvents']:
    lines.append("  " + literal(event) + ",")
lines += ["]", ""]
lines.append("/** world.md amendment 5: per-light fuel and warnings. */")
lines.append("export const LIGHT_SPECS: Record<string, { fuel: number; warnAt: number[] }> = " + literal({source['itemId']: {'fuel': source['fuel'], 'warnAt': source['warnAt']} for source in design['lightSources']}))
lines.append("")
lines.append("export const PUZZLE_IDS = " + literal([puzzle['id'] for puzzle in design['puzzles']]) + " as const")
open(output_path, 'w').write("\n".join(lines) + "\n")

walkthrough = ["# Lanternfall golden walkthrough (from world-design.json). '=' lines are expectations added in M3."]
walkthrough += design['walkthrough']
import os
if os.path.exists(walkthrough_path):
    print(f"kept existing {walkthrough_path} (it holds hand-added '=' expectations; delete it to regenerate)")
else:
    open(walkthrough_path, 'w').write("\n".join(walkthrough) + "\n")
print(f"rooms {len(design['rooms'])} items {len(design['items'])} walkthrough {len(design['walkthrough'])}")
