import type { AircraftSpec } from '../sim/aircraftSpec';
import type { AircraftState, FlightData } from '../sim/flightModel';
import type { FlyByWire } from '../sim/flyByWire';
import { DEG, FT, KT } from '../sim/math';
import type { Cockpit } from '../sim/simulation';

const STYLE = `
.hud { position: absolute; top: 12px; left: 12px; padding: 12px 16px; min-width: 230px;
  font: 14px/1.5 ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; color: #d8f5e6;
  background: rgba(6, 14, 20, 0.72); border: 1px solid rgba(120, 220, 170, 0.35); border-radius: 8px;
  pointer-events: none; user-select: none; }
.hud h1 { font-size: 13px; margin: 0 0 6px; letter-spacing: 0.08em; color: #8fd9b6; font-weight: 600; }
.hud .row { display: flex; justify-content: space-between; gap: 16px; }
.hud .label { color: #7fa79a; }
.hud .warn { margin-top: 8px; padding: 4px 8px; border-radius: 4px; font-weight: 700; text-align: center; }
.hud .warn.red { background: #b3261e; color: #fff; }
.hud .warn.amber { background: #c98a00; color: #111; }
.help { position: absolute; bottom: 40px; right: 12px; padding: 10px 14px;
  font: 12px/1.6 ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; color: #cfe3da;
  background: rgba(6, 14, 20, 0.6); border-radius: 8px; pointer-events: none; }
.help b { color: #fff; }
.banner { position: absolute; top: 40%; left: 50%; transform: translate(-50%, -50%); padding: 18px 28px;
  font: 600 22px/1.4 system-ui, sans-serif; color: #fff; background: rgba(10, 10, 14, 0.8);
  border-radius: 10px; text-align: center; display: none; }
.banner small { display: block; font-size: 14px; font-weight: 400; opacity: 0.8; }
`;

const HELP = `
<b>W/S</b> pitch · <b>A/D</b> roll · <b>Q/E</b> rudder<br>
<b>+/−</b> throttle · <b>V/C</b> flaps down/up · <b>G</b> gear<br>
<b>Tab</b> camera · <b>P</b> pause · <b>Enter</b> restart
`;

export class Hud {
  private readonly panel: HTMLDivElement;
  private readonly banner: HTMLDivElement;

  constructor(parent: HTMLElement) {
    const style = document.createElement('style');
    style.textContent = STYLE;
    document.head.appendChild(style);
    this.panel = document.createElement('div');
    this.panel.className = 'hud';
    const help = document.createElement('div');
    help.className = 'help';
    help.innerHTML = HELP;
    this.banner = document.createElement('div');
    this.banner.className = 'banner';
    parent.append(this.panel, help, this.banner);
  }

  showBanner(title: string | null, detail = '') {
    this.banner.style.display = title ? 'block' : 'none';
    if (title) this.banner.innerHTML = `${title}<small>${detail}</small>`;
  }

  update(spec: AircraftSpec, s: AircraftState, fd: FlightData, cockpit: Cockpit, fbw: FlyByWire, agl: number) {
    const heading = Math.round(fd.psi / DEG) % 360 || 360;
    const flap = spec.flaps[cockpit.flapIndex];
    const flapMoving = Math.abs(s.flapPosition - cockpit.flapIndex) > 0.01;
    const gearText = s.gearPosition >= 1 ? 'DOWN' : s.gearPosition <= 0 ? 'UP' : 'IN TRANSIT';
    const row = (label: string, value: string) =>
      `<div class="row"><span class="label">${label}</span><span>${value}</span></div>`;

    const warnings: string[] = [];
    const iasKt = fd.ias / KT;
    if (fd.alpha > fd.alphaStall) warnings.push('<div class="warn red">STALL</div>');
    else if (fbw.alphaProtectionActive) warnings.push('<div class="warn amber">ALPHA PROT</div>');
    if (iasKt > spec.limits.vmoKt || fd.mach > spec.limits.mmo) warnings.push('<div class="warn red">OVERSPEED</div>');
    if (flap.vfeKt !== null && iasKt > flap.vfeKt) warnings.push('<div class="warn red">FLAP OVERSPEED</div>');
    if (s.gearPosition > 0 && iasKt > spec.limits.vloKt) warnings.push('<div class="warn red">GEAR OVERSPEED</div>');
    if (agl < 1000 * FT && fd.verticalSpeed < -1500 * FT / 60 && s.gearPosition < 1) {
      warnings.push('<div class="warn red">TOO LOW · GEAR</div>');
    }

    this.panel.innerHTML = `
      <h1>${spec.name.toUpperCase()} · ${spec.basedOn}-based</h1>
      ${row('IAS', `${iasKt.toFixed(0)} kt`)}
      ${row('MACH', fd.mach.toFixed(3))}
      ${row('ALT', `${Math.round(s.alt / FT).toLocaleString()} ft`)}
      ${row('RADIO ALT', agl < 2500 * FT ? `${Math.round(agl / FT)} ft` : '—')}
      ${row('V/S', `${Math.round((fd.verticalSpeed / FT) * 60)} fpm`)}
      ${row('HDG', String(heading).padStart(3, '0') + '°')}
      ${row('PITCH / BANK', `${(fd.theta / DEG).toFixed(1)}° / ${(fd.phi / DEG).toFixed(0)}°`)}
      ${row('THRUST', `${Math.round(cockpit.throttle * 100)}% (N ${Math.round(s.thrustLevel * 100)}%)`)}
      ${row('FLAPS', `${flap.label}${flapMoving ? ' …' : ''}`)}
      ${row('GEAR', gearText)}
      ${warnings.join('')}
    `;
  }
}
