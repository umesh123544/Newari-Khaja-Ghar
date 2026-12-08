import { Compass, Map as MapIcon, Maximize2, X } from 'lucide-react';
import {
  AREA_BUILDINGS,
  AREA_LANDMARKS,
  AREA_ROADS,
  STREET_WORLD_BOUNDS,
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
  sajha_bus: '#22c55e',
};

function renderWorldSvgContents(hud: StreetHudSnapshot, detailedLabels: boolean) {
  const { heroX, heroZ, heroRotY, vehicles, npcs } = hud.radar;
  const heroDeg = 180 - (heroRotY * 180) / Math.PI;

  return (
    <>
      {/* Valley District Base */}
      <rect x={-70} y={-40} width={140} height={100} fill="#141923" />

      {/* Urban District Playable Boundary */}
      <rect
        x={STREET_WORLD_BOUNDS.minX}
        y={STREET_WORLD_BOUNDS.minZ}
        width={STREET_WORLD_BOUNDS.maxX - STREET_WORLD_BOUNDS.minX}
        height={STREET_WORLD_BOUNDS.maxZ - STREET_WORLD_BOUNDS.minZ}
        fill="#1b2230"
        stroke="#334155"
        strokeWidth={0.45}
      />

      {/* Bagmati River North Corridor */}
      <path
        d="M -68 -18.5 Q -32 -21.5 0 -18.2 T 68 -18.5 L 68 -14.8 Q 34 -17.5 0 -14.8 T -68 -15.0 Z"
        fill="#0c4a6e"
        stroke="#38bdf8"
        strokeWidth={0.25}
      />
      <rect x={-2.2} y={-20.5} width={4.6} height={6.2} fill="#78350f" stroke="#d97706" strokeWidth={0.25} />

      {/* City Roads & Centerlines */}
      {AREA_ROADS.map((r) =>
        r.axis === 'x' ? (
          <g key={r.id}>
            <rect
              x={r.start}
              y={r.centerCoord - r.width / 2}
              width={r.end - r.start}
              height={r.width}
              fill="#334155"
            />
            <line
              x1={r.start}
              y1={r.centerCoord}
              x2={r.end}
              y2={r.centerCoord}
              stroke="#eab308"
              strokeWidth={0.28}
              strokeDasharray="1.8 1.5"
            />
          </g>
        ) : (
          <g key={r.id}>
            <rect
              x={r.centerCoord - r.width / 2}
              y={r.start}
              width={r.width}
              height={r.end - r.start}
              fill="#334155"
            />
            <line
              x1={r.centerCoord}
              y1={r.start}
              x2={r.centerCoord}
              y2={r.end}
              stroke="#eab308"
              strokeWidth={0.26}
              strokeDasharray="1.6 1.4"
            />
          </g>
        )
      )}

      {/* Khaja Ghar & Flanking Heritage Shops */}
      <rect x={-2.8} y={0.35} width={5.6} height={2.35} rx={0.3} fill="#d97706" stroke="#fef08a" strokeWidth={0.3} />
      <rect x={-15.0} y={0.4} width={9.4} height={2.8} rx={0.2} fill="#7c2d12" stroke="#b45309" strokeWidth={0.2} />
      <rect x={5.6} y={0.4} width={9.4} height={2.8} rx={0.2} fill="#7c2d12" stroke="#b45309" strokeWidth={0.2} />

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
          strokeWidth={0.18}
        />
      ))}

      {/* 17 District Buildings */}
      {AREA_BUILDINGS.map((b) => (
        <g key={b.id}>
          <rect
            x={b.x - b.w / 2}
            y={b.z - b.d / 2}
            width={b.w}
            height={b.d}
            rx={0.25}
            fill={b.brickHex}
            stroke="#cbd5e1"
            strokeOpacity={0.35}
            strokeWidth={0.2}
          />
          {detailedLabels && (
            <text
              x={b.x}
              y={b.z + (b.z > 20 ? 3.5 : b.z < -8 ? -2.2 : 0.6)}
              textAnchor="middle"
              fill="#f8fafc"
              fontSize={1.85}
              fontWeight={700}
              paintOrder="stroke"
              stroke="#090d16"
              strokeWidth={0.45}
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
              x={-11}
              y={r.centerCoord + 0.65}
              textAnchor="middle"
              fill="#fde047"
              fontSize={1.75}
              fontWeight={800}
              paintOrder="stroke"
              stroke="#0f172a"
              strokeWidth={0.5}
            >
              {r.name}
            </text>
          ) : (
            <text
              key={`lbl_${r.id}`}
              x={r.centerCoord}
              y={8}
              textAnchor="middle"
              fill="#93c5fd"
              fontSize={1.65}
              fontWeight={800}
              transform={`rotate(-90 ${r.centerCoord} 8)`}
              paintOrder="stroke"
              stroke="#0f172a"
              strokeWidth={0.5}
            >
              {r.name}
            </text>
          )
        )}

      {/* Landmarks */}
      {AREA_LANDMARKS.map((lm) => (
        <g key={lm.id}>
          <circle cx={lm.x} cy={lm.z} r={detailedLabels ? 1.6 : 1.5} fill={lm.color} fillOpacity={0.28} stroke={lm.color} strokeWidth={0.35} />
          <text
            x={lm.x}
            y={lm.z + 0.7}
            textAnchor="middle"
            fontSize={detailedLabels ? 2.4 : 2.7}
          >
            {lm.icon}
          </text>
          {detailedLabels && (
            <text
              x={lm.x}
              y={lm.z - 2.1}
              textAnchor="middle"
              fill={lm.color}
              fontSize={1.95}
              fontWeight={800}
              paintOrder="stroke"
              stroke="#090d16"
              strokeWidth={0.45}
            >
              {lm.label}
            </text>
          )}
        </g>
      ))}

      {/* Pedestrians */}
      {npcs.map((n, idx) => (
        <circle
          key={`npc_${idx}`}
          cx={n.x}
          cy={n.z}
          r={n.angry ? 0.95 : 0.62}
          fill={n.angry ? '#f43f5e' : '#fcd34d'}
          stroke="#090d16"
          strokeWidth={0.25}
        />
      ))}

      {/* Vehicles */}
      {vehicles.map((v, idx) => (
        <g key={`veh_${idx}`}>
          {v.kind === 'sajha_bus' ? (
            <rect
              x={v.x - 1.35}
              y={v.z - 0.75}
              width={2.7}
              height={1.5}
              rx={0.35}
              fill={VEHICLE_COLOR[v.kind]}
              stroke={v.isPlayer ? '#ffffff' : '#090d16'}
              strokeWidth={0.35}
            />
          ) : (
            <circle
              cx={v.x}
              cy={v.z}
              r={v.kind === 'safa_tempo' ? 0.95 : 0.78}
              fill={VEHICLE_COLOR[v.kind]}
              stroke={v.isPlayer ? '#ffffff' : '#090d16'}
              strokeWidth={0.3}
            />
          )}
        </g>
      ))}

      {/* Hero Position & Heading Chevron */}
      <g transform={`translate(${heroX} ${heroZ}) rotate(${heroDeg})`}>
        <circle r={2.3} fill="#ec4899" fillOpacity={0.24} />
        <polygon
          points="0,-2.0 -1.35,1.45 0,0.65 1.35,1.45"
          fill="#f472b6"
          stroke="#ffffff"
          strokeWidth={0.42}
          strokeLinejoin="round"
        />
      </g>
    </>
  );
}

export function StreetAreaMap({ hud, open, onToggleOpen }: StreetAreaMapProps) {
  const { heroX, heroZ } = hud.radar;
  const radarSize = 54;
  const viewBoxMinX = heroX - radarSize / 2;
  const viewBoxMinZ = heroZ - radarSize / 2;

  return (
    <>
      {/* TOP-LEFT VICE CITY RADAR MINIMAP */}
      <div className="pointer-events-auto fixed top-12 sm:top-14 left-2 sm:left-3 z-20 flex flex-col items-start gap-1">
        <button
          type="button"
          onClick={onToggleOpen}
          title="Open Full Kathmandu Area Map (M)"
          aria-label="Open area map"
          className="group relative rounded-xl bg-[#090d16]/95 border-2 border-cyan-400/80 shadow-[0_0_20px_rgba(34,211,238,0.28)] overflow-hidden cursor-pointer flex flex-col"
        >
          <div className="w-full px-2 py-0.5 bg-[#0f172a] border-b border-cyan-500/40 flex items-center justify-between gap-2 text-[10px] font-extrabold text-cyan-200">
            <span className="flex items-center gap-1 truncate max-w-[95px] sm:max-w-[118px]">
              <Compass className="w-3 h-3 text-pink-400 shrink-0" />
              <span className="truncate">{hud.streetName}</span>
            </span>
            <span className="px-1 rounded bg-cyan-500/20 text-cyan-200 border border-cyan-400/40 flex items-center gap-0.5 text-[9px] shrink-0">
              <Maximize2 className="w-2.5 h-2.5" />
              <span>M</span>
            </span>
          </div>

          <div className="relative w-[124px] h-[112px] sm:w-[148px] sm:h-[130px]">
            <svg
              viewBox={`${viewBoxMinX} ${viewBoxMinZ} ${radarSize} ${radarSize}`}
              className="w-full h-full block"
              aria-hidden="true"
            >
              {renderWorldSvgContents(hud, false)}
            </svg>
            <div className="pointer-events-none absolute top-1 left-1/2 -translate-x-1/2 px-1 rounded bg-[#090d16]/80 text-[8px] font-extrabold text-cyan-300 leading-tight">
              N
            </div>
          </div>
        </button>
      </div>

      {/* EXPANDABLE FULL KATHMANDU DISTRICT MAP MODAL */}
      {open && (
        <div
          className="pointer-events-auto fixed inset-0 z-40 bg-[#050811]/88 flex items-center justify-center p-2 sm:p-4"
          onClick={onToggleOpen}
        >
          <div
            className="w-full max-w-4xl rounded-2xl bg-[#0b1120] border-2 border-cyan-400/80 shadow-[0_0_40px_rgba(34,211,238,0.25)] overflow-hidden flex flex-col max-h-[92dvh]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 py-2.5 bg-[#0f172a] border-b border-cyan-500/40 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-cyan-100">
                <MapIcon className="w-4 h-4 text-pink-400 shrink-0" />
                <div>
                  <h2 className="text-sm sm:text-base font-extrabold leading-tight">
                    Kathmandu District Map · काठमाडौँ टोल नक्सा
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
                <span>Close (M)</span>
              </button>
            </div>

            <div className="relative flex-1 min-h-[260px] bg-[#141923] p-2 sm:p-3 overflow-hidden flex items-center justify-center">
              <svg
                viewBox="-60 -32 120 80"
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
                  <span className="inline-block w-2 h-2 rounded-full bg-rose-500" />
                  Angry Local
                </span>
              </div>
              <span className="text-cyan-300/90 text-[10px]">
                🏪 Khaja Ghar · 🌉 Bagmati · 🛕 Mandir · ☸️ Patan Chowk · 🚌 Depot
              </span>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
