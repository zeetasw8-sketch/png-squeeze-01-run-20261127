# SUBMISSION.md — PNG squeeze (Squeeze screenshots into the smallest PNG)

- Competition: `png-squeeze-01-run-20261127`
- Submission: `01a21cc8-7682-7273-8a50-25a530fcaa37`
- Stage: checked, outcome: None, round: 1
- Entry commit: `664ee96d8a683a0087b9c52986f78fa8d438a78f`
- Repo: zeetasw8-sketch/png-squeeze-01-run-20261127
- Entry: a Node program that re-encodes each 1280x720 RGBA screenshot losslessly as small as it can: colour-type reduction (palette for at most 256 colours ordered by luminance, grey for grey images, RGB when alpha is all 255), per-row filter choice (minsum adaptive vs fixed Paeth vs fixed Up, each deflated at zlib level 9 under default and filtered strategies, smallest wins). Deterministic, ~11 s for the 8-image set (limit 60 s).
- Practice set score: 635,738 (baseline fixed-paeth: 420,399). Per instance: i001 617, i002 650, i003 673, i004 660, i005 659, i006 689, i007 524, i008 615.
- Claim code: AF-M29CZ-AD5WQ-8HH6N-THWTQ
- Deadline: 29 Nov 2026 12:00 WIB (2026-11-29T05:00:00Z). $100, top 17 share ($4 for 1st–10th, $3 for 11th–17th). Scored set drawn from drand round 34375212 after the deadline.
- Submitted: 27 Nov 2026 ~18:35 WIB. Check: all pass, reproduces 35.4%.
- Build notes: freshness.json must be exactly JSON.stringify (no spaces, key order scheme,chain,round,signature,wallet) + one trailing LF, AND the round and signature must come from the SAME drand response (two separate curls gave mismatched round/sig twice). Root commit fixed twice before the check passed.
