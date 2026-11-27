# SkyFalcon 3D: Tactical Flight Simulator

[![make.fun · best-flight-game-20261126-0057](https://make.fun/badge/best-flight-game-20261126-0057.svg)](https://make.fun/bounty/best-flight-game-20261126-0057?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057)
[![rank](https://make.fun/badge/best-flight-game-20261126-0057/deliremzi80/makefun-flight-game-20261126/rank.svg)](https://make.fun/bounty/best-flight-game-20261126-0057/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057)
[![reward](https://make.fun/badge/best-flight-game-20261126-0057/deliremzi80/makefun-flight-game-20261126/reward.svg)](https://make.fun/bounty/best-flight-game-20261126-0057?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057)

SkyFalcon 3D is a production-grade, 6-DOF tactical flight simulator built for the Makefun Flight Game Competition. Featuring authentic aerodynamic lift and drag curves, barometric atmospheric density variations, variable mass mechanics, a fuel burn and flameout system, and a roll-stabilized military vector HUD with Fresnel Lens Optical Landing System (FLOLS).

---

## 🚀 Key Simulation Architecture

### 1. 6-DOF Aerodynamic Physics Engine (`aircraft.js`)
* **Barometric Atmosphere**: Realistic air density $\rho = 1.225 \cdot e^{-h / 8500}$ driving dynamic pressure $q = \frac{1}{2}\rho v^2$.
* **Lift & Drag Polar**: Thin-airfoil linear lift slope up to critical stall angle ($\alpha_{stall} = 18.5^\circ$), followed by an exponential post-stall cliff.
* **Induced Drag**: Calculated using classical Prandtl lifting-line theory: $C_{D_i} = \frac{C_L^2}{\pi \cdot AR \cdot e}$ with aspect ratio $AR = 3.2$ and Oswald efficiency $e = 0.82$.
* **Parasitic Drag Adjustments**: Dynamically augmented by flaps ($+0.035$), airbrake ($+0.085$), landing gear ($+0.045$), and transonic compressibility drag rise above Mach 0.85.
* **Dynamic Control Authority**: Pitch, roll, and yaw control moments scale directly with dynamic pressure $q$.

### 2. Systems Simulation & Variable Load Dynamics
* **Fuel & Afterburner**: Baseline fuel burn rate is $0.05\%/\text{s} \times \text{throttle}$. Activating Afterburner ($>100\%$ throttle) multiplies fuel flow by $4.0\times$. Engine flameout occurs when fuel reaches $0\%$.
* **Retardant Water Dropper**: Carries 3,000 gallons of aerial fire retardant. Dropping at $450\text{ gal/s}$ reduces aircraft weight by $1.6\text{ kg/gal}$, dramatically improving thrust-to-weight ratio and climb rate in real-time.
* **Structural Load & Over-G**: Tracks continuous $G$-force and peak $G$. Sustained loads exceeding $7.5G$ induce airframe fatigue and structural damage.
* **Arrestor Wire Physics**: Deploying the tailhook while landing on CVN-78 between $z=1850$ and $z=2050$ engages the cross-deck pendant cables, decelerating the jet from 140+ knots to a full stop in $1.8\text{ seconds}$.

---

## 🎯 Tactical Missions & Sorties (`world.js`)

1. **Sortie 1: Canyon Recon Slalom**
   * High-speed low-level navigation through 12 illuminated neon gates winding through narrow mountain gorges and coastal sea level exits.
2. **Sortie 2: Wildfire Water Bomber**
   * Humanitarian firefighting mission over 6 blazing forest wildfire fronts. Low-level passes drop retardant slurry to suppress fires and raise containment to $100\%$.
3. **Sortie 3: Carrier Deck Arrested Landing**
   * Trapping aboard the *USS Gerald R. Ford (CVN-78)* in open ocean waters. Features an authentic 3.5° FLOLS (Fresnel Lens Optical Landing System) "meatball" and ILS localizer/glideslope needles.

---

## 🛩️ Tactical Avionics HUD (`hud.js`)

SkyFalcon 3D features a high-fidelity collimated green vector HUD:
* **Roll-Stabilized Pitch Ladder**: Dynamic pitch rungs with dive dashed lines and climb solid tick marks.
* **Airspeed & Altitude Scrolling Tapes**: Calibrated airspeed box, Mach number, MSL altitude, and vertical speed indicator (VSI).
* **Compass Heading Ribbon**: Top lubber line and cardinal headings (N, 03, 06, E, 12, 15, S, 21, 24, W, 30, 33).
* **FLOLS Meatball & ILS Needles**: Real-time glideslope error indications during carrier approach.
* **Annunciators & Alerts**: Real-time indicators for `GEAR`, `FLAPS`, `BRAKE`, `HOOK`, `BINGO FUEL`, and `OVER-G WARNING`.

---

## 🎮 Flight Controls

| Key | Function |
|---|---|
| **W / S** | Pitch Down / Pitch Up |
| **A / D** | Roll Left / Roll Right |
| **Q / E** | Rudder Yaw Left / Right |
| **SHIFT** | Throttle Up (101%–150% Afterburner) |
| **CTRL** | Throttle Down / Idle |
| **C** | Toggle Cockpit View / Chase View |
| **F** | Toggle High-Lift Flaps |
| **B** | Toggle Aerodynamic Airbrake |
| **G** | Toggle Retractable Landing Gear |
| **H** | Deploy Tailhook for Carrier Wire Trap |
| **SPACE** | Release Retardant Water Slurry |

---

## 📸 Deterministic Screenshot Staging

Supports query parameter `?shot=<name>&seed=1` to stage the 4 iconic captures:
- `?shot=carrier` - Carrier 3-wire trap approach on 3.5° glideslope with FLOLS meatball.
- `?shot=wildfire` - Low-level retardant release over raging mountain forest fire.
- `?shot=cockpit` - Cockpit view with luminous pitch ladder and canyon vista.
- `?shot=slalom` - High-G supersonic 45° bank through glowing canyon ring.
