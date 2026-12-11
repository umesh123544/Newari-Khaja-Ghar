import { Compass, Map as MapIcon, Maximize2, X } from 'lucide-react';
import {
  AREA_BRIDGES,
  AREA_BUILDINGS,
  AREA_LANDMARKS,
  AREA_ROADS,
  STREET_WORLD_BOUNDS,
  getGodawariStreamCenterX,
  getGodawariStreamHalfWidth,
  getRiverCenterZ,
  getRiverHalfWidth,
} from '../three/streetAreaConfig';
import type { StreetHudSnapshot, VehicleKind } from '../three/streetSandbox';

interface StreetAreaMapProps {
  hud: StreetHudSnapshot;
  open: boolean;
  onToggleOpen: () => void;
}

const VEHICLE_COLOR: Record<VehicleKind, string> = {
  motorbike: '#38bdf8',
  scooter: '#f59e0b',
  safa_tempo: '#2dd4bf',
  car: '#f43f5e',
  police_car: '#2563eb',
  sajha_bus: '#22c55e',
  plane: '#e0f2fe',
  helicopter: '#fb923c',
};

function buildBagmatiSvgPath(): string {
  const topPts: string[] = [];
  const botPts: string[] = [];
  for (let x = -90; x <= 162; x += 6) {
    const cz = getRiverCenterZ(x);
    const hw = getRiverHalfWidth(x);
    topPts.push(`${x.toFixed(1)} ${(cz - hw).toFixed(2)}`);
    botPts.unshift(`${x.toFixed(1)} ${(cz + hw).toFixed(2)}`);
  }
  return `M ${topPts[0]} L ${topPts.slice(1).join(' L ')} L ${botPts.join(' L ')} Z`;
}

function buildGodawariStreamSvgPath(): string {
  const leftPts: string[] = [];
  const rightPts: string[] = [];
  for (let z = 45; z <= 68; z += 2) {
    const cx = getGodawariStreamCenterX(z);
    const hw = getGodawariStreamHalfWidth(z);
    leftPts.push(`${(cx - hw).toFixed(2)} ${z.toFixed(1)}`);
    rightPts.unshift(`${(cx + hw).toFixed(2)} ${z.toFixed(1)}`);
  }
  return `M ${leftPts[0]} L ${leftPts.slice(1).join(' L ')} L ${rightPts.join(' L ')} Z`;
}

const BAGMATI_RIVER_PATH = buildBagmatiSvgPath();
const GODAWARI_STREAM_PATH = buildGodawariStreamSvgPath();

function renderWorldSvgContents(hud: StreetHudSnapshot, detailedLabels: boolean) {
  const { heroX, heroZ, heroRotY, vehicles, npcs, policeChopper } = hud.radar;
  const heroDeg = 180 - (heroRotY * 180) / Math.PI;
  const worldW = STREET_WORLD_BOUNDS.maxX - STREET_WORLD_BOUNDS.minX;
  const worldH = STREET_WORLD_BOUNDS.maxZ - STREET_WORLD_BOUNDS.minZ;

  return (
    <>
      {/* Outer Valley Backdrop */}
      <rect x={-110} y={-70} width={295} height={160} fill="#0e141f" />

      {/* Expanded Valley Playable Boundary */}
      <rect
        x={STREET_WORLD_BOUNDS.minX}
        y={STREET_WORLD_BOUNDS.minZ}
        width={worldW}
        height={worldH}
        fill="#1b2230"
        stroke="#334155"
        strokeWidth={0.55}
      />

      {/* Dandakanda North Hills & Ridge Terraces */}
      <rect x={-90} y={-52} width={252} height={31} fill="#18232c" />
      <path
        d="M -88 -34 Q -42 -40 0 -35 T 156 -34"
        fill="none"
        stroke="#334155"
        strokeWidth={0.45}
        strokeDasharray="2.5 2.0"
      />
      <path
        d="M -88 -47 Q -40 -51 0 -47 T 156 -47"
        fill="none"
        stroke="#475569"
        strokeWidth={0.4}
        strokeDasharray="2.2 1.8"
      />

      {/* Outer Jungle Belts (West Nagarjun, East Gokarna, South Phulchoki) */}
      <rect x={-90} y={-52} width={35} height={120} fill="#12271e" fillOpacity={0.92} />
      <rect x={55} y={-52} width={37} height={120} fill="#12271e" fillOpacity={0.92} />
      <rect x={-90} y={44} width={252} height={24} fill="#12271e" fillOpacity={0.92} />

      {/* Tribhuvan International Airport Plateau, Apron, Runway 02/20 & Buildings */}
      <rect x={92} y={-11.5} width={70} height={59.5} fill="#1e293b" stroke="#334155" strokeWidth={0.4} />
      <rect x={112} y={-9.5} width={26} height={55} fill="#475569" />
      <rect x={135} y={-7.1} width={7.5} height={6.2} fill="#475569" />
      <rect x={135} y={36.9} width={7.5} height={6.2} fill="#475569" />
      <rect x={139} y={-10} width={12} height={56} fill="#0f172a" stroke="#94a3b8" strokeWidth={0.35} />
      <line
        x1={145}
        y1={-7.5}
        x2={145}
        y2={43.5}
        stroke="#f8fafc"
        strokeWidth={0.45}
        strokeDasharray="2.4 1.8"
      />
      <rect x={102.9} y={3.2} width={8.2} height={21.6} rx={0.4} fill="#0284c7" stroke="#e2e8f0" strokeWidth={0.3} />
      <circle cx={109} cy={-3.8} r={2.1} fill="#10b981" stroke="#f8fafc" strokeWidth={0.35} />
      <rect x={108} y={31.2} width={11} height={10.6} rx={0.4} fill="#64748b" stroke="#cbd5e1" strokeWidth={0.3} />
      <circle cx={123.5} cy={31} r={2.8} fill="none" stroke="#facc15" strokeWidth={0.45} />

      {/* Flowing Rivers (North Bagmati + South Godawari Forest Khola) */}
      <path
        d={BAGMATI_RIVER_PATH}
        fill="#0c4a6e"
        stroke="#38bdf8"
        strokeWidth={0.32}
      />
      <path
        d={GODAWARI_STREAM_PATH}
        fill="#0c4a6e"
        stroke="#38bdf8"
        strokeWidth={0.3}
      />

      {/* Roads: City Streets, Hill Ridge Highway & Jungle Gravel Trails */}
      {AREA_ROADS.map((r) => {
        const roadFill =
          r.surface === 'jungle' ? '#4a3a2b' : r.surface === 'hill' ? '#3f4b5e' : '#334155';
        const dashColor =
          r.surface === 'jungle' ? '#d97706' : r.surface === 'hill' ? '#cbd5e1' : '#eab308';
        return r.axis === 'x' ? (
          <g key={r.id}>
            <rect
              x={r.start}
              y={r.centerCoord - r.width / 2}
              width={r.end - r.start}
              height={r.width}
              fill={roadFill}
            />
            <line
              x1={r.start}
              y1={r.centerCoord}
              x2={r.end}
              y2={r.centerCoord}
              stroke={dashColor}
              strokeWidth={0.32}
              strokeDasharray="2.0 1.6"
            />
          </g>
        ) : (
          <g key={r.id}>
            <rect
              x={r.centerCoord - r.width / 2}
              y={r.start}
              width={r.width}
              height={r.end - r.start}
              fill={roadFill}
            />
            <line
              x1={r.centerCoord}
              y1={r.start}
              x2={r.centerCoord}
              y2={r.end}
              stroke={dashColor}
              strokeWidth={0.3}
              strokeDasharray="1.8 1.5"
            />
          </g>
        );
      })}

      {/* Bridges (Swayambhu Pul, Boudha Pul, Stone Footbridge, Godawari Timber Pul) */}
      {AREA_BRIDGES.map((b) => {
        const w = b.axis === 'z' ? b.width : b.length;
        const h = b.axis === 'z' ? b.length : b.width;
        const deckFill = b.style === 'concrete' ? '#64748b' : '#78350f';
        const railStroke = b.style === 'concrete' ? '#e2e8f0' : '#f59e0b';
        return (
          <g key={b.id}>
            <rect
              x={b.centerX - w / 2}
              y={b.centerZ - h / 2}
              width={w}
              height={h}
              rx={0.35}
              fill={deckFill}
              stroke={railStroke}
              strokeWidth={0.42}
            />
          </g>
        );
      })}

      {/* Hero Home (4-Room House) & Flanking Heritage Shops */}
      <rect x={-4.0} y={0.65} width={8.0} height={8.0} rx={0.35} fill="#d97706" stroke="#fef08a" strokeWidth={0.35} />
      <line x1={0} y1={0.65} x2={0} y2={8.65} stroke="#78350f" strokeWidth={0.22} />
      <line x1={-4.0} y1={4.65} x2={4.0} y2={4.65} stroke="#78350f" strokeWidth={0.22} />
      <rect x={-15.0} y={0.65} width={9.3} height={2.35} rx={0.2} fill="#7c2d12" stroke="#b45309" strokeWidth={0.22} />
      <rect x={5.7} y={0.65} width={9.3} height={2.35} rx={0.2} fill="#7c2d12" stroke="#b45309" strokeWidth={0.22} />

      {/* North Opposite Shops */}
      {[-8.9, -3.9, 4.1, 9.1].map((bx) => (
        <rect
          key={`opp_${bx}`}
          x={bx - 2.1}
          y={-13.2}
          width={4.2}
          height={2.5}
          rx={0.2}
          fill="#64331d"
          stroke="#9a3412"
          strokeWidth={0.2}
        />
      ))}

      {/* District Buildings */}
      {AREA_BUILDINGS.map((b) => (
        <g key={b.id}>
          <rect
            x={b.x - b.w / 2}
            y={b.z - b.d / 2}
            width={b.w}
            height={b.d}
            rx={0.28}
            fill={b.brickHex}
            stroke="#cbd5e1"
            strokeOpacity={0.35}
            strokeWidth={0.22}
          />
          {detailedLabels && (
            <text
              x={b.x}
              y={b.z + (b.z > 20 ? 3.8 : b.z < -8 ? -2.4 : 0.7)}
              textAnchor="middle"
              fill="#f8fafc"
              fontSize={2.15}
              fontWeight={700}
              paintOrder="stroke"
              stroke="#090d16"
              strokeWidth={0.5}
            >
              {b.name}
            </text>
          )}
        </g>
      ))}

      {/* Named Road Labels on Full Map */}
      {detailedLabels &&
        AREA_ROADS.map((r) =>
          r.axis === 'x' ? (
            <text
              key={`lbl_${r.id}`}
              x={r.id === 'dandakanda_ridge' ? -24 : r.id === 'phulchoki_jungle' ? -26 : -11}
              y={r.centerCoord + 0.75}
              textAnchor="middle"
              fill={r.surface === 'jungle' ? '#86efac' : r.surface === 'hill' ? '#e2e8f0' : '#fde047'}
              fontSize={2.2}
              fontWeight={800}
              paintOrder="stroke"
              stroke="#0f172a"
              strokeWidth={0.6}
            >
              {r.name}
            </text>
          ) : (
            <text
              key={`lbl_${r.id}`}
              x={r.centerCoord}
              y={r.id === 'nagarjun_jungle' || r.id === 'gokarna_jungle' ? -6 : 9}
              textAnchor="middle"
              fill={r.surface === 'jungle' ? '#86efac' : '#93c5fd'}
              fontSize={2.15}
              fontWeight={800}
              transform={`rotate(-90 ${r.centerCoord} ${
                r.id === 'nagarjun_jungle' || r.id === 'gokarna_jungle' ? -6 : 9
              })`}
              paintOrder="stroke"
              stroke="#0f172a"
              strokeWidth={0.6}
            >
              {r.name}
            </text>
          )
        )}

      {/* Landmarks */}
      {AREA_LANDMARKS.map((lm) => (
        <g key={lm.id}>
          <circle
            cx={lm.x}
            cy={lm.z}
            r={detailedLabels ? 2.15 : 1.6}
            fill={lm.color}
            fillOpacity={0.3}
            stroke={lm.color}
            strokeWidth={0.42}
          />
          <text
            x={lm.x}
            y={lm.z + 0.85}
            textAnchor="middle"
            fontSize={detailedLabels ? 2.9 : 2.7}
          >
            {lm.icon}
          </text>
          {detailedLabels && (
            <text
              x={lm.x}
              y={lm.z - 2.6}
              textAnchor="middle"
              fill={lm.color}
              fontSize={2.4}
              fontWeight={800}
              paintOrder="stroke"
              stroke="#090d16"
              strokeWidth={0.55}
            >
              {lm.label}
            </text>
          )}
        </g>
      ))}

      {/* Pedestrians & Nepal Police */}
      {npcs.map((n, idx) =>
        n.isPolice ? (
          <g key={`npc_${idx}`} transform={`translate(${n.x} ${n.z})`}>
            <circle r={1.65} fill="#2563eb" fillOpacity={0.34} />
            <circle
              r={1.08}
              fill="#1d4ed8"
              stroke="#ef4444"
              strokeWidth={0.45}
            />
          </g>
        ) : (
          <circle
            key={`npc_${idx}`}
            cx={n.x}
            cy={n.z}
            r={n.angry ? 1.05 : 0.72}
            fill={n.angry ? '#f43f5e' : '#fcd34d'}
            stroke="#090d16"
            strokeWidth={0.28}
          />
        )
      )}

      {/* Vehicles */}
      {vehicles.map((v, idx) => (
        <g key={`veh_${idx}`}>
          {v.kind === 'plane' ? (
            <g transform={`translate(${v.x} ${v.z})`}>
              <polygon
                points="0,-2.5 0.55,-0.45 2.75,0.4 2.75,1.1 0.55,0.8 0.45,2.05 1.2,2.6 1.2,3.0 0,2.7 -1.2,3.0 -1.2,2.6 -0.45,2.05 -0.55,0.8 -2.75,1.1 -2.75,0.4 -0.55,-0.45"
                fill={VEHICLE_COLOR.plane}
                stroke={v.isPlayer ? '#38bdf8' : '#0f172a'}
                strokeWidth={0.35}
                strokeLinejoin="round"
              />
            </g>
          ) : v.kind === 'helicopter' ? (
            <g transform={`translate(${v.x} ${v.z})`}>
              <circle
                r={1.65}
                fill={VEHICLE_COLOR.helicopter}
                fillOpacity={0.24}
                stroke={v.isPlayer ? '#38bdf8' : '#f97316'}
                strokeWidth={0.32}
              />
              <line x1={-1.85} y1={-1.85} x2={1.85} y2={1.85} stroke="#f8fafc" strokeWidth={0.42} />
              <line x1={-1.85} y1={1.85} x2={1.85} y2={-1.85} stroke="#f8fafc" strokeWidth={0.42} />
              <circle r={0.75} fill={VEHICLE_COLOR.helicopter} stroke="#0f172a" strokeWidth={0.28} />
            </g>
          ) : v.kind === 'sajha_bus' ? (
            <rect
              x={v.x - 1.5}
              y={v.z - 0.85}
              width={3.0}
              height={1.7}
              rx={0.35}
              fill={VEHICLE_COLOR[v.kind]}
              stroke={v.isPlayer ? '#ffffff' : '#090d16'}
              strokeWidth={0.4}
            />
          ) : v.kind === 'police_car' ? (
            <g transform={`translate(${v.x} ${v.z})`}>
              <rect
                x={-1.22}
                y={-0.68}
                width={2.44}
                height={1.36}
                rx={0.42}
                fill="#1d4ed8"
                stroke={v.isPlayer ? '#ffffff' : '#f8fafc'}
                strokeWidth={0.34}
              />
              <rect x={-0.38} y={-0.55} width={0.36} height={1.1} rx={0.12} fill="#ef4444" />
              <rect x={0.02} y={-0.55} width={0.36} height={1.1} rx={0.12} fill="#38bdf8" />
            </g>
          ) : v.kind === 'car' ? (
            <rect
              x={v.x - 1.15}
              y={v.z - 0.65}
              width={2.3}
              height={1.3}
              rx={0.4}
              fill={VEHICLE_COLOR[v.kind]}
              stroke={v.isPlayer ? '#ffffff' : '#090d16'}
              strokeWidth={0.38}
            />
          ) : (
            <circle
              cx={v.x}
              cy={v.z}
              r={v.kind === 'safa_tempo' ? 1.05 : 0.86}
              fill={VEHICLE_COLOR[v.kind]}
              stroke={v.isPlayer ? '#ffffff' : '#090d16'}
              strokeWidth={0.34}
            />
          )}
        </g>
      ))}

      {/* Active Police Helicopter Air Support Marker */}
      {policeChopper && (
        <g transform={`translate(${policeChopper.x} ${policeChopper.z})`}>
          <circle
            r={3.2}
            fill="#ef4444"
            fillOpacity={0.18}
            stroke="#38bdf8"
            strokeWidth={0.42}
            strokeDasharray="1.1 0.8"
          />
          <line x1={-2.2} y1={-2.2} x2={2.2} y2={2.2} stroke="#f8fafc" strokeWidth={0.46} />
          <line x1={-2.2} y1={2.2} x2={2.2} y2={-2.2} stroke="#f8fafc" strokeWidth={0.46} />
          <circle r={0.95} fill="#1d4ed8" stroke="#ef4444" strokeWidth={0.38} />
        </g>
      )}

      {/* Hero Position & Heading Chevron */}
      <g transform={`translate(${heroX} ${heroZ}) rotate(${heroDeg})`}>
        <circle r={2.6} fill="#ec4899" fillOpacity={0.26} />
        <polygon
          points="0,-2.35 -1.55,1.65 0,0.75 1.55,1.65"
          fill="#f472b6"
          stroke="#ffffff"
          strokeWidth={0.46}
          strokeLinejoin="round"
        />
      </g>
    </>
  );
}

export function StreetAreaMap({ hud, open, onToggleOpen }: StreetAreaMapProps) {
  const { heroX, heroZ } = hud.radar;
  const radarSize = 58;
  const viewBoxMinX = heroX - radarSize / 2;
  const viewBoxMinZ = heroZ - radarSize / 2;

  return (
    <>
      {/* TOP-LEFT VICE CITY RADAR MINIMAP (Compact on mobile, standard on desktop) */}
      <div className="pointer-events-auto fixed top-10 sm:top-14 left-[max(0.45rem,env(safe-area-inset-left))] sm:left-3 z-20 flex flex-col items-start gap-1">
        <button
          type="button"
          onClick={onToggleOpen}
          title="Open Full Kathmandu Valley Area Map"
          aria-label="Open area map"
          className="group relative rounded-lg sm:rounded-xl bg-[#090d16]/95 border border-cyan-400/80 sm:border-2 shadow-[0_0_16px_rgba(34,211,238,0.26)] overflow-hidden cursor-pointer flex flex-col min-w-[44px] min-h-[44px]"
        >
          <div className="w-full px-1.5 py-0.5 sm:px-2 bg-[#0f172a] border-b border-cyan-500/40 flex items-center justify-between gap-1 sm:gap-2 text-[8px] sm:text-[10px] font-extrabold text-cyan-200">
            <span className="flex items-center gap-0.5 sm:gap-1 truncate max-w-[46px] sm:max-w-[116px]">
              <Compass className="w-2.5 h-2.5 sm:w-3 sm:h-3 text-pink-400 shrink-0" />
              <span className="truncate">{hud.streetName}</span>
            </span>
            <span className="p-0.5 sm:px-1 rounded bg-cyan-500/20 text-cyan-200 border border-cyan-400/40 flex items-center shrink-0">
              <Maximize2 className="w-2 h-2 sm:w-2.5 sm:h-2.5" />
            </span>
          </div>

          <div className="relative w-[72px] h-[60px] sm:w-[144px] sm:h-[124px]">
            <svg
              viewBox={`${viewBoxMinX} ${viewBoxMinZ} ${radarSize} ${radarSize}`}
              className="w-full h-full block"
              aria-hidden="true"
            >
              {renderWorldSvgContents(hud, false)}
            </svg>
            <div className="pointer-events-none absolute top-0.5 left-1/2 -translate-x-1/2 px-0.5 sm:px-1 rounded bg-[#090d16]/80 text-[7px] sm:text-[8px] font-extrabold text-cyan-300 leading-tight">
              N
            </div>
          </div>
        </button>
      </div>

      {/* EXPANDABLE FULL KATHMANDU VALLEY MAP MODAL (Hills, Jungle & Bridges) */}
      {open && (
        <div
          className="pointer-events-auto fixed inset-0 z-40 bg-[#050811]/88 flex items-center justify-center p-2 sm:p-4"
          onClick={onToggleOpen}
        >
          <div
            className="w-full max-w-5xl rounded-2xl bg-[#0b1120] border-2 border-cyan-400/80 shadow-[0_0_40px_rgba(34,211,238,0.25)] overflow-hidden flex flex-col max-h-[92dvh]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 py-2.5 bg-[#0f172a] border-b border-cyan-500/40 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-cyan-100">
                <MapIcon className="w-4 h-4 text-pink-400 shrink-0" />
                <div>
                  <h2 className="text-sm sm:text-base font-extrabold leading-tight">
                    Kathmandu Valley Map · शहर, डाँडाकाँडा, जंगल र पुल नक्सा
                  </h2>
                  <p className="text-[11px] text-cyan-300/85 font-semibold">
                    Current Location: <span className="text-amber-300">{hud.streetName}</span>
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={onToggleOpen}
                aria-label="Close map"
                className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-cyan-100 border border-cyan-500/40 text-xs font-extrabold flex items-center gap-1 cursor-pointer"
              >
                <X className="w-4 h-4" />
                <span>Close</span>
              </button>
            </div>

            <div className="relative flex-1 min-h-[260px] bg-[#0e141f] p-2 sm:p-3 overflow-hidden flex items-center justify-center">
              <svg
                viewBox="-92 -55 256 128"
                className="w-full h-full max-h-[68dvh] rounded-xl border border-slate-700"
              >
                {renderWorldSvgContents(hud, true)}
              </svg>
            </div>

            <div className="px-4 py-2 bg-[#0f172a] border-t border-cyan-500/30 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-200 font-semibold">
              <div className="flex flex-wrap items-center gap-3">
                <span className="flex items-center gap-1">
                  <span className="inline-block w-2.5 h-2.5 rounded-full bg-pink-400 border border-white" />
                  Hero (You)
                </span>
                <span className="flex items-center gap-1">
                  <span className="inline-block w-3 h-2 rounded-sm bg-sky-100 border border-sky-400" />
                  Plane
                </span>
                <span className="flex items-center gap-1">
                  <span className="inline-block w-2.5 h-2.5 rounded-full bg-orange-400 border border-white" />
                  Helicopter
                </span>
                <span className="flex items-center gap-1">
                  <span className="inline-block w-3 h-2 rounded-sm bg-rose-500" />
                  Car
                </span>
                <span className="flex items-center gap-1">
                  <span className="inline-block w-2.5 h-2.5 rounded-full bg-sky-400" />
                  Bike
                </span>
                <span className="flex items-center gap-1">
                  <span className="inline-block w-2.5 h-2.5 rounded-full bg-amber-400" />
                  Scooter
                </span>
                <span className="flex items-center gap-1">
                  <span className="inline-block w-2.5 h-2.5 rounded-full bg-teal-400" />
                  Tempo
                </span>
                <span className="flex items-center gap-1">
                  <span className="inline-block w-3 h-2 rounded-sm bg-green-500" />
                  Sajha Bus
                </span>
                <span className="flex items-center gap-1">
                  <span className="inline-block w-3 h-2 rounded-sm bg-blue-600 border border-red-400" />
                  Police Car
                </span>
                <span className="flex items-center gap-1">
                  <span className="inline-block w-2.5 h-2.5 rounded-full bg-blue-600 border border-red-500" />
                  Nepal Police / Heli
                </span>
                <span className="flex items-center gap-1">
                  <span className="inline-block w-2 h-2 rounded-full bg-rose-400" />
                  Angry Local
                </span>
              </div>
              <span className="text-cyan-300/90 text-[10px]">
                🏠 My Home (4 Rooms) · 🚓 Police Office · 🛫 Airport · 🚁 Helipad · 🌉 Bridges · ⛰️ Hills
              </span>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
