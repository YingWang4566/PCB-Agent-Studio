# Reproducing the PIC workspace

Run from the repository root with Python 3.12. No process PDK is required.

    python -m pip install klayout==0.30.12
    python scripts/export_pic_assets.py
    python scripts/check_pic.py

To refresh native PNGs with desktop KLayout (tested with 0.30.5), run
`klayout -z -nc -rd design_only=1 -r scripts/render_native_layouts.py`.
Keep the design_only flag to leave the historical gallery alone.
The browser reads the checked-in files. To exercise the exported site with
Chrome installed, build with GITHUB_PAGES=true, install Playwright locally
(`npm install --no-save --package-lock=false playwright`), then run
`node scripts/check-pic.mjs`. Screenshots are local ignored files.

## Design origin and limitations

- ring, amzi and bank are independently constructed here using KLayout primitives
  on a 1 nm grid. The four independent interferometers are a test array, with
  rectangular MMI placeholders and no packaging, edge couplers or calibrated PDK.
- filterbank is the existing local eight-ring array from the SCISSOR block in
  scripts/curate_repair_gallery.py. The new checks do not cover this older asset.
- Earlier third-party notebook replays were retired. The original ACADLab
  copyright and permission notice remain in THIRD-PARTY-ACADLab-MIT.txt.
- The historical repair archive retains all 40 trials (16 clean and 24 residual
  under specpda.mock_geometry@1.0.0). Three selected examples include two
  separate engineering demonstrations. Keep these apart from the routing lab.

## Routing experiment

One synthetic monitor clearance problem, 6 offsets × 3 transition spans.
The two 500 nm guides approach to 100 nm in the original layout. The modified
arm uses two half-cosine transitions at x=112 and 148 µm. Ports and monitor
remain fixed. Every candidate has its own mask and report under routes/.
The index holds the GDS SHA-256, polygons, raw marker boxes, lengths and XOR
area for inspection. KLayout reopens the GDS, merges WG 1/0, checks width
400 nm and space 200 nm, and compares connected components against fixed
probe groups. A binary search finds the largest passing integer separation
threshold in nm. Probe membership alone cannot detect every loop opening.

Selection requires no markers, correct groups, requested extra clearance,
transition design radius 2 span²/(π² offset) ≥ 10 µm and unwrapped phase
change within budget. Among feasible rows minimize symmetric difference area.
The browser reranks offline candidates. A rejected preview remains inspectable
even with no feasible solution. No automatic edit is made to the original.
The 18 candidates belong to one task. This is a separate teaching rule set,
not the SpecPDA benchmark scorer or foundry signoff.

Power = (1 + cos(2π n_eff ΔL / λ))/2, with n_eff=2.4, constant ideal splitters
and design polyline lengths before grid rounding (100 intervals per transition).
Phase change uses upper-arm length change at 1550 nm. Neither measure captures
dispersion, scattering, bends, process bias or parasitic coupling to the
monitor. Do not infer real optical preservation from a passing threshold.
