# SUBMISSION.md — PNG squeeze (Squeeze screenshots into the smallest PNG)

- Competition: `png-squeeze-01-run-20261127`
- Submission: `01a21e58-6be4-75de-8cfe-1fae4d0d05cc`
- Stage: scored, outcome: None, round: 2 (passed checks as checked at submit ~01:50 WIB, then advanced to scoring)
- Entry commit: `f7fb99fab2fe5b7e918953411b4724f5f3f71eca`
- Repo: zeetasw8-sketch/png-squeeze-01-run-20261127
- Entry: v2 of the Node PNG optimizer — colour-type reduction (palette for at most 256 colours, grey, RGB) plus per-row filter choice over minsum, minent (entropy cost), fixed Paeth, fixed Up, fixed Sub, fixed None, fixed Average, each deflated at zlib level 9 under default and filtered strategies, smallest wins; palette images try both luminance and frequency ordering. Deterministic, ~11 s for the 8-image set (limit 60 s).
- Practice set score: v2 698,630 vs v1 635,738 (baseline fixed-paeth: 420,399). Per instance v2: i001 718, i005 742, i008 700.
- Claim code: AF-0A8DJ-TD88W-838G1-BGXHP
- Deadline: 29 Nov 2026 12:00 WIB (2026-11-29T05:00:00Z). $100, top 17 share. Scored set drawn from drand round 34375212 after the deadline.
- Submitted: 28 Nov 2026 ~01:50 WIB. Check: ok:true, all pass; bundle carries 1 attached Muse usage record (muse-spark-1.3).
- Note: this v2 entry REPLACES the v1 submission 01a21cc8-7682-7273-8a50-25a530fcaa37 as the final entry.
