#!/usr/bin/env bash
# Plays the Lanternfall golden walkthrough on seeds 1..N (default 100) and fails if any seed
# does not win at full score with no failed commands.
set -euo pipefail
cd "$(dirname "$0")/.."
seed_count="${1:-100}"
bad_seeds=()
for seed in $(seq 1 "$seed_count"); do
  result=$(node lib/adventure/cli.ts --world lanternfall --seed "$seed" \
    --script lib/adventure/worlds/lanternfall/walkthrough.txt --json 2>/dev/null | tail -1)
  if ! grep -q '"ended":"won","score":150,"maxScore":150,.*"failures":\[\]' <<<"$result"; then
    bad_seeds+=("$seed")
  fi
done
if ((${#bad_seeds[@]})); then
  echo "walkthrough failed on seeds: ${bad_seeds[*]}"
  exit 1
fi
echo "walkthrough wins at 150/150 on seeds 1-$seed_count"
