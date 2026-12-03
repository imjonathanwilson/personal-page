# Lanternfall console

This folder holds the React side of the Lanternfall game: the console, the manual window and autosave. The game's commands, checks and rules are in `lib/adventure/CLAUDE.md`. For console-only changes, run:
- `npm run -s test:adventure`
- `LD_LIBRARY_PATH=$HOME/.cache/playwright-syslibs npm run -s test:adventure:e2e`

Before merging, run the full Playwright suite and the terminal-only build (`bash scripts/e2e-terminal-only.sh`), because the console shares the terminal panel and the 3D camera with the rest of the site.
