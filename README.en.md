<div align="center">

<img src="icons/icon-512.png" width="112" alt="">

<h1>Toggle Clamp Force Calculator (clamp-calc)</h1>

<p><b>A web tool that finds the clamping force and handle force while the handle of a hold-down toggle clamp is closed, from its linkage dimensions.</b><br>
It also gives the clamping force at the over-center locked position, whether your hand force can close the clamp, and a check against the catalog holding capacity and arm opening angle.</p>

<p>
<a href="https://kotaooka.github.io/clamp-calc/en/"><b>Open the web app</b></a> ·
<a href="https://kotaooka.github.io/qc-workbench/en/"><b>QC Workbench</b></a> ·
<a href="#features"><b>Features</b></a> ·
<a href="#verification"><b>Verification</b></a> ·
<a href="README.md" lang="ja"><b>日本語</b></a>
</p>

<p>
<a href="https://github.com/kotaooka/clamp-calc/actions/workflows/test.yml"><img src="https://img.shields.io/github/actions/workflow/status/kotaooka/clamp-calc/test.yml?branch=main&style=flat&label=tests" alt="tests"></a>
<img src="https://img.shields.io/badge/PWA-offline-1d5c96?style=flat" alt="PWA offline">
<a href="LICENSE"><img src="https://img.shields.io/github/license/kotaooka/clamp-calc?style=flat&color=1d5c96" alt="License"></a>
</p>

<p>
<img src="docs/screenshots/en-main.png" width="800" alt="Screen">
</p>

</div>

- No installation needed: open it in your browser.
- **Your data and files never leave this device.** All calculations run in your browser.
- The fonts (BIZ UDPGothic, IBM Plex Mono) are loaded from Google Fonts, so opening the page connects to Google's servers.
- Your inputs are saved in this browser and restored the next time you open it.
- Once opened, it **works offline**. You can also add it to your phone or PC as an app.

## Features

### Why rigid-body formulas are not enough

If you treat a toggle mechanism as rigid bodies, the clamping force is handle force × mechanical advantage, and the mechanical advantage becomes infinite at dead center. The real clamping force does not become infinite, and after the handle passes dead center and hits the stop, the clamping force remains even when you let go of the handle. What sets this clamping force is how far the spindle is screwed in (the adjustment) and how easily the clamp body, spindle and workpiece deflect (the stiffness).

This tool solves the motion of the linkage exactly as rigid bodies, and from the point of contact onward gives the clamping force as "interference × equivalent stiffness".

### Inputs

#### Clamp geometry (locked position)

Enter the coordinates of six points in mm, with the handle closed against the stop (Y points up). You can also drag the ○ marks in the drawing.

| Point | Meaning |
|---|---|
| A | Clamp arm pivot (on the base) |
| B | Joint between the clamp arm and the coupler (handle or link) |
| C | Joint between the coupler and the rocker |
| D | Base pivot of the rocker (link or handle) |
| S | Spindle tip (touches the workpiece) |
| H | Handle grip |

Choose one of two handle mountings.

- **Clamp arm holds the handle**: the handle is attached to the clamp arm at B, and the link connects C to D on the base
- **Base holds the handle**: the handle is attached to the base at D, and the link connects C to B on the clamp arm

In both, dead center is the position where B, C and D are in a straight line, and the clamp arm is at its lowest. The position you enter is treated as the side past dead center, and opening is assumed to go back through dead center.

#### Contact and stiffness

- **Equivalent stiffness k [N/mm]**: the spring constant at the spindle tip, combining the clamp body, spindle and workpiece. You can find it by measuring the clamping force with a load cell while changing the adjustment: increase in clamping force ÷ increase in adjustment. If you do not know it, use a provisional value to see the trend
- **Adjustment e [mm]**: how far the spindle is screwed in beyond just touching at dead center. You can also enter it from the number of turns and the pitch
- **Handle opening angle [°]**: how far the handle turns from the locked position to fully open (catalog value)
- **Hand force [N]** (optional): the force you can apply at the grip. The tool shows whether that force can push the clamp over center and the largest adjustment it can push over

#### Catalog values (optional)

- **Holding capacity [N]** and the spindle position for that value (horizontal distance from pivot A): the tool gives the allowable value at your spindle position and checks the maximum clamping force against it
- **Arm opening angle [°]**: compared with the clamp arm opening angle calculated from your dimensions. A difference of more than 10° is flagged. This is for catching input mistakes in the dimensions. Catalog opening angles can carry a range (DESTACO 207 lists "+10°"), so the guide for the difference is 10°

The holding capacity is the largest force that can be applied to the closed clamp arm without deforming any part, and is set by the manufacturer by testing ([DESTACO's explanation](https://www.destaco.com/resources/how-to-buy-guides/how-to-calculate-exerting-force-clamping-force--holding-capacity)). Manufacturers may also call it holding force or maximum clamping force. The "clamping force" on MISUMI product pages is described as the largest force that can hold the workpiece when locked, which is this value. The exerting force, handle force × mechanical advantage, is a different and much smaller value, so it is not entered here. The catalog holding capacity is measured with the spindle at the position closest to the base, and becomes smaller the farther out the spindle is mounted.

### Outputs

- **Chart of clamping force and handle force by handle angle**: the horizontal axis is the handle angle with 0° at dead center (positive in the closing direction). Lines mark first contact, dead center and the locked position. Sliding across the chart shows the position at that angle in the drawing above
- **Maximum clamping force** (when passing dead center, k × e) and the check against the allowable value (○ Within limit / ✕ Exceeds limit)
- **Clamping force when locked** (less the amount the spindle backs off past dead center)
- **Over-center angle** and **first contact angle**
- **Maximum handle force** and the angle where it occurs (force at the grip, perpendicular to the handle). Past dead center it becomes negative, and the handle keeps turning toward closed even if you let go. If you enter a hand force, whether the clamp can be closed (○ / ✕) is shown together with a horizontal line on the chart
- **Largest adjustment you can push over**: the largest adjustment your hand force can push over center, and the maximum clamping force at that adjustment
- **Link force at dead center** (compression or tension) and **reaction at pivot A**
- **Clamp arm opening angle** and how far the spindle rises when fully open. If you enter the arm opening angle, the difference from it

"Copy results (for Excel)" copies the results together with your inputs in a form you can paste into Excel.

![Chart](docs/screenshots/en-plot.png)

![Example with the handle on the base](docs/screenshots/en-base.png)

## Calculation definitions

1. The four-bar linkage of base, clamp arm, coupler and rocker is treated as rigid bodies. The rocker angle is stepped by 0.02° and the position of each part is solved from the locked position, through dead center, to fully open (intersection of two circles; the assembly closer to the previous position is chosen)
2. The position where the spindle tip S is lowest is dead center, and the contact surface is placed at the height where the interference δ = e at dead center
3. The clamping force at each position is F = k·δ (0 when not in contact)
4. The handle force is found by the principle of virtual work: F·dδ = Fh × (the part of the grip's travel perpendicular to the handle)
5. The link force and the reaction at pivot A are found at dead center, where the handle force is 0, from the moment balance of the clamp arm about A
6. The holding capacity is converted assuming the moment about the pivot (holding capacity × spindle position) is constant (allowable value = holding capacity × catalog spindle position ÷ your spindle position). This is the same method as DESTACO's conversion
7. The largest adjustment you can push over is the adjustment at which the maximum handle force equals your hand force, found by bisection (the motion of the linkage does not depend on the adjustment, so only the forces are recalculated)

Not included: friction, self-weight, return springs, differences in deflection between parts (all lumped into k), and tilt of the workpiece (the clamping force is taken as vertical).

## Notes on use

- The clamping force is set by the product of k and e, so the accuracy of k directly sets the accuracy of the result. For process control, enter a measured k
- If the over-center angle is close to 0, the reaction from the workpiece may push the handle open. The screen shows a warning
- If the over-center angle is large, the spindle backs off at the locked position and the clamping force drops. The screen shows when the clamping force when locked becomes 0
- The example dimensions are made-up values for showing the motion, not the dimensions of a real product. Their opening ratios are close to the SUPER TOOL clamps sold by MISUMI (example with the handle on the clamp arm, vertical handle: arm about 75° for a handle of 80°; example with the handle on the base, horizontal handle: arm about 65° for a handle of 65°). The values on the MISUMI product pages are, for the horizontal handle type, arm 75°, 65° and 55° for handles of 75°, 55° and 65°, and for the vertical handle type TDS10F, arm 50° for a handle of 80°

## Verification

The calculations are implemented without external libraries and come with verification tests (run by GitHub Actions on every push).

- The length of each member stays the same in every position
- At dead center, B, C and D are in a straight line and the spindle is at its lowest
- The handle force, solved again separately from virtual work using the force and moment balance of the handle, link and clamp arm, matches (5 points for each of the two handle mountings)
- The handle force is positive before dead center, negative past it, and almost 0 at dead center
- Maximum clamping force = k·e, clamping force when locked = k·(e − spindle back-off), and both are proportional to the stiffness
- Moment balance of the link force at dead center
- The holding capacity conversion matches the example in the [DESTACO document](https://www.destaco.com/resources/how-to-buy-guides/how-to-calculate-exerting-force-clamping-force--holding-capacity) (4450 N at 49.5 mm → 2736 N at 80.5 mm)
- The two example geometries are checked against a separate implementation written in Python without using this tool's code (the four-bar linkage solved in 0.001° steps, with the handle force from force and moment balance): 14 values of over-center angle, clamping force when locked, maximum handle force, clamp arm opening angle and largest adjustment for hand forces of 20 N, 100 N and 1000 N. The largest difference is 0.002 % relative for forces and adjustments, and 0.009° for angles (from this tool's 0.02° step)
- At the largest adjustment you can push over, the maximum handle force equals the hand force; 2 % more cannot be pushed over and 2 % less can. The check and the largest adjustment never disagree
- Check of the arm opening angle (the difference, and the flag when it exceeds 10°)
- With the example dimensions, the arm opening is 0.6 to 1.2 times the handle opening angle and the over-center angle is 1° to 3°
- A locked position exactly at dead center, geometries that do not pass dead center, and detection of input errors
- **English version**: every Japanese string on the page and in the scripts has a translation, the generated English page matches the Japanese page, no Japanese is left in the English version, and the value placeholders ({0} and so on) match between the original and the translation

## For developers

The file layout, tests and publishing steps are in [docs/development.md](docs/development.md) (in Japanese).

## License

[MIT License](LICENSE)
