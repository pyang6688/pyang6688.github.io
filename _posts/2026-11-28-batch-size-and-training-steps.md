---
title: "Why does doubling the batch size halve the number of updates?"
---

Suppose I have 1.2 million tokens to train on. If I use 12,000 tokens per optimizer update, I get 100 updates. If I use 24,000, I get 50. Both runs see the same number of tokens.

## Count one update

Let $$T$$ be the total number of training tokens and $$B$$ the number of tokens used for one optimizer update, summed across devices and gradient accumulation steps. When every batch is full and $$T$$ is divisible by $$B$$, the number of updates is

$$
N = \frac{T}{B}.
$$

## Check it in Python

```python
total_tokens = 1_200_000
for tokens_per_update in (12_000, 24_000):
    updates = total_tokens // tokens_per_update
    print(f"{tokens_per_update:,} tokens per update → {updates} updates")
```

When comparing these two training runs, I would label the horizontal axis explicitly. At step 50 the larger-batch run has seen all 1.2 million tokens. The smaller-batch run has seen 600,000.
