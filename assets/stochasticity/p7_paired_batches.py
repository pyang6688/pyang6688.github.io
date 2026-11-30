"""Grade the batch-pairing prediction from five existing Stanford CS312 runs."""
import argparse
import csv
import json
from itertools import combinations
from math import hypot
from pathlib import Path
from statistics import correlation, fmean, median, pstdev
from urllib.request import Request, urlopen

RUNS = {
    "0.00075": "3934cb28", "0.0015": "b8d8f3d9", "0.003": "98b06b21",
    "0.006": "4c058c47", "0.012": "cf58ee11",
}
STEPS = range(7375, 9375)  # The final 2,000 zero-indexed optimizer steps.
CACHE = Path(__file__).with_name("p7_training_losses.csv")
QUERY = """
query($id: String!, $specs: [JSONString!]!) {
  project(name: "public-alchemy-a4", entityName: "hashimoto-group") {
    run(name: $id) { displayName sampledHistory(specs: $specs) }
  }
}"""


def download(lr, run_id):
    # W&B indexes log events separately from optimizer steps. Read a wider range.
    spec = {"keys": ["_step", "optimizer_step", "train_loss"],
            "samples": 5000, "minStep": 7300, "maxStep": 9500}
    payload = {"query": QUERY, "variables": {"id": run_id, "specs": [json.dumps(spec)]}}
    request = Request("https://api.wandb.ai/graphql", data=json.dumps(payload).encode(),
                      headers={"Content-Type": "application/json"})
    with urlopen(request, timeout=45) as response:
        result = json.load(response)
    if result.get("errors"):
        raise ValueError(result["errors"])
    run = result["data"]["project"]["run"]
    if run["displayName"] != f"a4-d8-lr{lr}":
        raise ValueError(f"Unexpected run for {run_id}")
    records = sorted((row["optimizer_step"], row["train_loss"])
                     for row in run["sampledHistory"][0] if row["optimizer_step"] in STEPS)
    if [step for step, _ in records] != list(STEPS):
        raise ValueError(f"Incomplete or duplicate training history for {run_id}")
    return [loss for _, loss in records]


def load_cache():
    with CACHE.open(newline="") as stream:
        rows = list(csv.DictReader(stream))
    if [int(row["optimizer_step"]) for row in rows] != list(STEPS):
        raise ValueError("Cached steps must be consecutive and complete")
    return {lr: [float(row[lr]) for row in rows] for lr in RUNS}


def residuals(losses):
    return [losses[t] - fmean(losses[t - 25:t + 26]) for t in range(25, len(losses) - 25)]


def score(histories):
    residual = {lr: residuals(losses) for lr, losses in histories.items()}
    ratios = []
    print("Peak LR A   Peak LR B   Matched SD   Independent SD   Ratio   Correlation")
    for lr_a, lr_b in combinations(RUNS, 2):
        a, b = residual[lr_a], residual[lr_b]
        matched = pstdev(x - y for x, y in zip(a, b))
        # Exact SD over every combination of a step from A and a step from B.
        independent = hypot(pstdev(a), pstdev(b))
        ratio = independent / matched
        ratios.append(ratio)
        print(f"{lr_a:>9}   {lr_b:>9}   {matched:10.6f}   {independent:14.6f}"
              f"   {ratio:5.2f}   {correlation(a, b):.6f}")
    print(f"Median ratio = {median(ratios):.4f} (range {min(ratios):.2f} to {max(ratios):.2f})")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--live", action="store_true", help="read the original public W&B logs")
    args = parser.parse_args()
    if args.live or not CACHE.is_file():
        histories = {lr: download(lr, run_id) for lr, run_id in RUNS.items()}
    else:
        histories = load_cache()
    score(histories)
