import { memo, useEffect, useState } from 'react';
import { Compass, Map as MapIcon, Maximize2, X } from 'lucide-react';
import {
  AREA_BANKS,
  AREA_BRIDGES,
  AREA_BUILDINGS,
  AREA_CITIES,
  AREA_LANDMARKS,
  AREA_ROADS,
  AREA_WEAPON_SHOPS,
  PHEWA_BARAHI_ISLAND,
  STREET_WORLD_BOUNDS,
  getGodawariStreamCenterX,
  getGodawariStreamHalfWidth,
  getRaptiRiverCenterZ,
  getRaptiRiverHalfWidth,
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
  boat: '#0ea5e9',
};

function buildBagmatiSvgPath(): string {
  const topPts: string[] = [];
  const botPts: string[] = [];
  for (let x = -196; x <= 218; x += 6) {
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
  for (let z = 45; z <= 92; z += 3) {
    const cx = getGodawariStreamCenterX(z);
    const hw = getGodawariStreamHalfWidth(z);
    leftPts.push(`${(cx - hw).toFixed(2)} ${z.toFixed(1)}`);
    rightPts.unshift(`${(cx + hw).toFixed(2)} ${z.toFixed(1)}`);
  }
  return `M ${leftPts[0]} L ${leftPts.slice(1).join(' L ')} L ${rightPts.join(' L ')} Z`;
}

function buildRaptiRiverSvgPath(): string {
  const topPts: string[] = [];
  const botPts: string[] = [];
  for (let x = -108; x <= 128; x += 6) {
    const cz = getRaptiRiverCenterZ(x);
    const hw = getRaptiRiverHalfWidth(x);
    topPts.push(`${x.toFixed(1)} ${(cz - hw).toFixed(2)}`);
    botPts.unshift(`${x.toFixed(1)} ${(cz + hw).toFixed(2)}`);
  }
  return `M ${topPts[0]} L ${topPts.slice(1).join(' L ')} L ${botPts.join(' L ')} Z`;
}

const BAGMATI_RIVER_PATH = buildBagmatiSvgPath();
const GODAWARI_STREAM_PATH = buildGodawariStreamSvgPath();
const RAPTI_RIVER_PATH = buildRaptiRiverSvgPath();

const StaticWorldLayers = memo(function StaticWorldLayers({
  detailedLabels,
}: {
  detailedLabels: boolean;
}) {
  const worldW = STREET_WORLD_BOUNDS.maxX - STREET_WORLD_BOUNDS.minX;
  const worldH = STREET_WORLD_BOUNDS.maxZ - STREET_WORLD_BOUNDS.minZ;

  return (
    <>
      {/* Outer Valley & Regional Backdrop */}
      <rect
        x={STREET_WORLD_BOUNDS.minX - 24}
        y={STREET_WORLD_BOUNDS.minZ - 24}
        width={worldW + 48}
        height={worldH + 48}
        fill="#0b111c"
      />

      {/* Expanded Multi-City Playable World Boundary */}
      <rect
        x={STREET_WORLD_BOUNDS.minX}
        y={STREET_WORLD_BOUNDS.minZ}
        width={worldW}
        height={worldH}
        fill="#16212a"
        stroke="#334155"
        strokeWidth={detailedLabels ? 1.4 : 0.6}
      />

      {/* Northern Himalayan Snow Foothills Band */}
      <rect
        x={STREET_WORLD_BOUNDS.minX}
        y={STREET_WORLD_BOUNDS.minZ}
        width={worldW}
        height={42}
        fill="#1e293b"
        fillOpacity={0.72}
      />

      {/* City District Urban Basins */}
      {AREA_CITIES.map((city) => (
        <rect
          key={`basin_${city.id}`}
          x={city.minX}
          y={city.minZ}
          width={city.maxX - city.minX}
          height={city.maxZ - city.minZ}
          rx={4}
          fill={city.id === 'nagarkot' ? '#1f1d33' : '#1e2736'}
          stroke={city.accentColor}
          strokeOpacity={detailedLabels ? 0.55 : 0.3}
          strokeWidth={detailedLabels ? 1.0 : 0.45}
        />
      ))}

      {/* Central Dandakanda Hills & Outer Jungle Belts */}
      <rect x={-90} y={-52} width={182} height={31} fill="#18232c" />
      <rect x={-90} y={-52} width={35} height={120} fill="#12271e" fillOpacity={0.88} />
      <rect x={55} y={-52} width={37} height={120} fill="#12271e" fillOpacity={0.88} />
      <rect x={-90} y={44} width={252} height={24} fill="#12271e" fillOpacity={0.88} />

      {/* Pokhara Phewa Lake & Tal Barahi Island */}
      <rect
        x={-351}
        y={-46}
        width={53}
        height={120}
        rx={12}
        fill="#0c4a6e"
        stroke="#38bdf8"
        strokeWidth={detailedLabels ? 1.0 : 0.4}
      />
      <circle
        cx={PHEWA_BARAHI_ISLAND.x}
        cy={PHEWA_BARAHI_ISLAND.z}
        r={PHEWA_BARAHI_ISLAND.radius}
        fill="#9a3412"
        stroke="#fde68a"
        strokeWidth={detailedLabels ? 0.8 : 0.35}
      />
      {/* Lakeside Ghat & Barahi Wooden Piers */}
      <rect x={-302.9} y={16.6} width={12.2} height={2.8} rx={0.4} fill="#92400e" stroke="#fde68a" strokeWidth={0.35} />
      <rect x={-318.0} y={16.75} width={5.2} height={2.5} rx={0.35} fill="#92400e" stroke="#fde68a" strokeWidth={0.32} />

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

      {/* Pokhara Airstrip & Helipad */}
      <rect x={-238} y={22} width={24} height={28} fill="#475569" stroke="#94a3b8" strokeWidth={0.35} />
      <rect x={-224} y={23} width={8} height={26} fill="#0f172a" stroke="#e2e8f0" strokeWidth={0.35} />
      <circle cx={-232} cy={36} r={3.1} fill="none" stroke="#facc15" strokeWidth={0.5} />

      {/* Bhaktapur & Nagarkot Helipads */}
      <circle cx={334} cy={26} r={3.6} fill="#334155" stroke="#facc15" strokeWidth={0.6} />
      <circle cx={173} cy={-178} r={3.6} fill="#334155" stroke="#facc15" strokeWidth={0.6} />

      {/* Bharatpur / Chitwan Airstrip & Helipad */}
      <rect x={52} y={198} width={32} height={14} fill="#475569" stroke="#94a3b8" strokeWidth={0.35} />
      <rect x={54} y={200} width={28} height={10} fill="#0f172a" stroke="#e2e8f0" strokeWidth={0.35} />
      <circle cx={56} cy={180} r={3.2} fill="#334155" stroke="#facc15" strokeWidth={0.55} />

      {/* Flowing Rivers (North Bagmati, Godawari Khola, Chitwan Rapti) */}
      <path d={BAGMATI_RIVER_PATH} fill="#0c4a6e" stroke="#38bdf8" strokeWidth={detailedLabels ? 0.8 : 0.32} />
      <path d={GODAWARI_STREAM_PATH} fill="#0c4a6e" stroke="#38bdf8" strokeWidth={detailedLabels ? 0.7 : 0.3} />
      <path d={RAPTI_RIVER_PATH} fill="#0c4a6e" stroke="#38bdf8" strokeWidth={detailedLabels ? 0.85 : 0.35} />

      {/* Roads: City Streets, Inter-City Highways, Hill Ridge Road & Jungle Trails */}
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
              strokeWidth={detailedLabels ? 0.65 : 0.32}
              strokeDasharray="2.5 1.8"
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
              strokeWidth={detailedLabels ? 0.65 : 0.3}
              strokeDasharray="2.4 1.8"
            />
          </g>
        );
      })}

      {/* Bridges */}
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

      {/* City Buildings Across All 5 Nepali Cities */}
      {AREA_BUILDINGS.map((b) => (
        <rect
          key={b.id}
          x={b.x - b.w / 2}
          y={b.z - b.d / 2}
          width={b.w}
          height={b.d}
          rx={0.35}
          fill={b.brickHex}
          stroke="#cbd5e1"
          strokeOpacity={0.45}
          strokeWidth={detailedLabels ? 0.45 : 0.22}
        />
      ))}

      {/* Enterable Banks Across Kathmandu, Pokhara, Bhaktapur & Chitwan */}
      {AREA_BANKS.map((bank) => (
        <g
          key={bank.id}
          transform={`translate(${bank.centerX} ${bank.centerZ}) rotate(${(-bank.rotY * 180) / Math.PI})`}
        >
          <rect
            x={-4.4}
            y={-3.1}
            width={8.8}
            height={6.2}
            rx={0.4}
            fill="#065f46"
            stroke="#fde047"
            strokeWidth={detailedLabels ? 0.65 : 0.35}
          />
          <rect x={-3.6} y={3.1} width={7.2} height={0.75} fill="#047857" />
        </g>
      ))}

      {/* Enterable Weapon Shops Across Kathmandu, Pokhara, Bhaktapur & Chitwan */}
      {AREA_WEAPON_SHOPS.map((shop) => (
        <g
          key={shop.id}
          transform={`translate(${shop.centerX} ${shop.centerZ}) rotate(${(-shop.rotY * 180) / Math.PI})`}
        >
          <rect
            x={-4.0}
            y={-2.6}
            width={8.0}
            height={5.2}
            rx={0.4}
            fill="#991b1b"
            stroke="#fb923c"
            strokeWidth={detailedLabels ? 0.65 : 0.35}
          />
          <rect x={-3.2} y={2.6} width={6.4} height={0.65} fill="#ea580c" />
        </g>
      ))}

      {/* Prominent Regional City Labels in Full Map */}
      {detailedLabels &&
        AREA_CITIES.map((city) => (
          <g key={`city_lbl_${city.id}`}>
            <text
              x={city.centerX}
              y={city.minZ - 6}
              textAnchor="middle"
              fill={city.accentColor}
              fontSize={10.5}
              fontWeight={900}
              paintOrder="stroke"
              stroke="#050811"
              strokeWidth={2.4}
            >
              {city.name} ({city.nepaliName})
            </text>
          </g>
        ))}

      {/* Landmarks */}
      {AREA_LANDMARKS.map((lm) => (
        <g key={lm.id}>
          <circle
            cx={lm.x}
            cy={lm.z}
            r={detailedLabels ? 4.8 : 1.6}
            fill={lm.color}
            fillOpacity={0.28}
            stroke={lm.color}
            strokeWidth={detailedLabels ? 0.95 : 0.42}
          />
          <text
            x={lm.x}
            y={lm.z + (detailedLabels ? 2.2 : 0.85)}
            textAnchor="middle"
            fontSize={detailedLabels ? 6.4 : 2.7}
          >
            {lm.icon}
          </text>
          {detailedLabels && (
            <text
              x={lm.x}
              y={lm.z - 6.4}
              textAnchor="middle"
              fill={lm.color}
              fontSize={5.4}
              fontWeight={800}
              paintOrder="stroke"
              stroke="#050811"
              strokeWidth={1.3}
            >
              {lm.label}
            </text>
          )}
        </g>
      ))}
    </>
  );
});

function DynamicWorldMarkers({
  hud,
  detailedLabels,
}: {
  hud: StreetHudSnapshot;
  detailedLabels: boolean;
}) {
  const { heroX, heroZ, heroRotY, vehicles, npcs, policeChopper } = hud.radar;
  const heroDeg = 180 - (heroRotY * 180) / Math.PI;
  const markerScale = detailedLabels ? 2.4 : 1;

  return (
    <>
      {/* Pedestrians & Nepal Police */}
      {npcs.map((n, idx) =>
        n.isPolice ? (
          <g key={`npc_${idx}`} transform={`translate(${n.x} ${n.z}) scale(${markerScale})`}>
            <circle r={1.65} fill="#2563eb" fillOpacity={0.34} />
            <circle r={1.08} fill="#1d4ed8" stroke="#ef4444" strokeWidth={0.45} />
          </g>
        ) : (
          <circle
            key={`npc_${idx}`}
            cx={n.x}
            cy={n.z}
            r={(n.angry ? 1.05 : 0.72) * (detailedLabels ? 1.9 : 1)}
            fill={n.angry ? '#f43f5e' : '#fcd34d'}
            stroke="#090d16"
            strokeWidth={detailedLabels ? 0.55 : 0.28}
          />
        )
      )}

      {/* Vehicles */}
      {vehicles.map((v, idx) => (
        <g key={`veh_${idx}`} transform={`translate(${v.x} ${v.z}) scale(${markerScale})`}>
          {v.kind === 'plane' ? (
            <polygon
              points="0,-2.5 0.55,-0.45 2.75,0.4 2.75,1.1 0.55,0.8 0.45,2.05 1.2,2.6 1.2,3.0 0,2.7 -1.2,3.0 -1.2,2.6 -0.45,2.05 -0.55,0.8 -2.75,1.1 -2.75,0.4 -0.55,-0.45"
              fill={VEHICLE_COLOR.plane}
              stroke={v.isPlayer ? '#38bdf8' : '#0f172a'}
              strokeWidth={0.35}
              strokeLinejoin="round"
            />
          ) : v.kind === 'helicopter' ? (
            <g>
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
              x={-1.5}
              y={-0.85}
              width={3.0}
              height={1.7}
              rx={0.35}
              fill={VEHICLE_COLOR[v.kind]}
              stroke={v.isPlayer ? '#ffffff' : '#090d16'}
              strokeWidth={0.4}
            />
          ) : v.kind === 'police_car' ? (
            <g>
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
              x={-1.15}
              y={-0.65}
              width={2.3}
              height={1.3}
              rx={0.4}
              fill={VEHICLE_COLOR[v.kind]}
              stroke={v.isPlayer ? '#ffffff' : '#090d16'}
              strokeWidth={0.38}
            />
          ) : v.kind === 'boat' ? (
            <g>
              <polygon
                points="-1.95,0 -0.92,-0.64 0.92,-0.64 1.95,0 0.92,0.64 -0.92,0.64"
                fill={VEHICLE_COLOR.boat}
                stroke={v.isPlayer ? '#ffffff' : '#fef08a'}
                strokeWidth={0.36}
                strokeLinejoin="round"
              />
              <line x1={-0.9} y1={0} x2={0.9} y2={0} stroke="#fde68a" strokeWidth={0.3} />
            </g>
          ) : (
            <circle
              cx={0}
              cy={0}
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
        <g transform={`translate(${policeChopper.x} ${policeChopper.z}) scale(${markerScale})`}>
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
      <g transform={`translate(${heroX} ${heroZ}) rotate(${heroDeg}) scale(${detailedLabels ? 2.8 : 1})`}>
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
  const [isCompactMobile, setIsCompactMobile] = useState<boolean>(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return true;
    return window.matchMedia(
      '(max-width: 960px), (max-height: 580px), (hover: none), (pointer: coarse)'
    ).matches;
  });

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia(
      '(max-width: 960px), (max-height: 580px), (hover: none), (pointer: coarse)'
    );
    const sync = () => setIsCompactMobile(mq.matches);
    sync();
    if (typeof mq.addEventListener === 'function') {
      mq.addEventListener('change', sync);
      return () => mq.removeEventListener('change', sync);
    }
    mq.addListener(sync);
    return () => mq.removeListener(sync);
  }, []);

  const { heroX, heroZ } = hud.radar;
  const radarSize =
    hud.drivingVehicle === 'plane' || hud.drivingVehicle === 'helicopter' ? 145 : 58;
  const viewBoxMinX = heroX - radarSize / 2;
  const viewBoxMinZ = heroZ - radarSize / 2;

  return (
    <>
      {/* TOP-LEFT RADAR MINIMAP (Extra tiny below top bar on mobile, full radar on desktop) */}
      <div
        className={`pointer-events-auto fixed z-20 flex flex-col items-start gap-1 ${
          isCompactMobile
            ? 'top-9 sm:top-11 left-[max(0.35rem,env(safe-area-inset-left))]'
            : 'top-14 left-3'
        }`}
      >
        <button
          type="button"
          onClick={onToggleOpen}
          title="Open Full Nepal Cities Map"
          aria-label="Open area map"
          className={`group relative bg-[#090d16]/95 border-cyan-400/80 shadow-[0_0_12px_rgba(34,211,238,0.22)] overflow-hidden cursor-pointer flex flex-col ${
            isCompactMobile
              ? 'rounded-md border'
              : 'rounded-xl border-2'
          }`}
        >
          <div
            className={`w-full bg-[#0f172a] border-b border-cyan-500/40 flex items-center justify-between font-extrabold text-cyan-200 leading-tight ${
              isCompactMobile
                ? 'px-1 py-[1px] gap-0.5 text-[7px]'
                : 'px-2 py-0.5 gap-2 text-[10px]'
            }`}
          >
            <span
              className={`flex items-center truncate ${
                isCompactMobile ? 'gap-0.5 max-w-[34px]' : 'gap-1 max-w-[112px]'
              }`}
            >
              <Compass
                className={`text-pink-400 shrink-0 ${
                  isCompactMobile ? 'w-2 h-2' : 'w-3 h-3'
                }`}
              />
              <span className="truncate">{hud.streetName}</span>
            </span>
            <span
              className={`rounded bg-cyan-500/20 text-cyan-200 border border-cyan-400/40 flex items-center shrink-0 ${
                isCompactMobile ? 'p-[1px]' : 'px-1 py-[1px]'
              }`}
            >
              <Maximize2
                className={isCompactMobile ? 'w-1.5 h-1.5' : 'w-2.5 h-2.5'}
              />
            </span>
          </div>

          <div
            className={
              isCompactMobile
                ? 'relative w-[46px] h-[34px]'
                : 'relative w-[136px] h-[116px]'
            }
          >
            <svg
              viewBox={`${viewBoxMinX} ${viewBoxMinZ} ${radarSize} ${radarSize}`}
              className="w-full h-full block"
              aria-hidden="true"
            >
              <StaticWorldLayers detailedLabels={false} />
              <DynamicWorldMarkers hud={hud} detailedLabels={false} />
            </svg>
            <div
              className={`pointer-events-none absolute top-0.5 left-1/2 -translate-x-1/2 px-0.5 rounded bg-[#090d16]/80 font-extrabold text-cyan-300 leading-tight ${
                isCompactMobile ? 'text-[6px]' : 'text-[8px]'
              }`}
            >
              N
            </div>
          </div>
        </button>
      </div>

      {/* EXPANDABLE FULL NEPAL 5-CITY MAP MODAL */}
      {open && (
        <div
          className="pointer-events-auto fixed inset-0 z-40 bg-[#050811]/88 flex items-center justify-center p-1.5 sm:p-4"
          onClick={onToggleOpen}
        >
          <div
            className="w-full max-w-5xl rounded-2xl bg-[#0b1120] border-2 border-cyan-400/80 shadow-[0_0_40px_rgba(34,211,238,0.25)] overflow-hidden flex flex-col max-h-[90%]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-3 py-1.5 sm:px-4 sm:py-2.5 bg-[#0f172a] border-b border-cyan-500/40 flex items-center justify-between gap-2 shrink-0">
              <div className="flex items-center gap-2 text-cyan-100 min-w-0">
                <MapIcon className="w-4 h-4 text-pink-400 shrink-0" />
                <div className="min-w-0">
                  <h2 className="text-xs sm:text-base font-extrabold leading-tight truncate">
                    Nepal Cities Map · काठमाडौँ, पोखरा, भक्तपुर, चितवन र नगरकोट नक्सा
                  </h2>
                  <p className="text-[10px] sm:text-[11px] text-cyan-300/85 font-semibold truncate">
                    Current Location: <span className="text-amber-300">{hud.streetName}</span>
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={onToggleOpen}
                aria-label="Close map"
                className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-cyan-100 border border-cyan-500/40 text-xs font-extrabold flex items-center gap-1 cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
                <span>Close</span>
              </button>
            </div>

            <div className="relative flex-1 min-h-0 bg-[#0b111c] p-1.5 sm:p-3 overflow-hidden flex items-center justify-center">
              <svg
                viewBox={`${STREET_WORLD_BOUNDS.minX - 16} ${STREET_WORLD_BOUNDS.minZ - 14} ${
                  STREET_WORLD_BOUNDS.maxX - STREET_WORLD_BOUNDS.minX + 32
                } ${STREET_WORLD_BOUNDS.maxZ - STREET_WORLD_BOUNDS.minZ + 28}`}
                className="w-full h-full rounded-xl border border-slate-700"
              >
                <StaticWorldLayers detailedLabels={true} />
                <DynamicWorldMarkers hud={hud} detailedLabels={true} />
              </svg>
            </div>

            <div className="px-3 py-1.5 sm:px-4 sm:py-2 bg-[#0f172a] border-t border-cyan-500/30 flex flex-wrap items-center justify-between gap-1.5 text-[10px] sm:text-[11px] text-slate-200 font-semibold shrink-0">
              <div className="flex flex-wrap items-center gap-2 sm:gap-3">
                <span className="flex items-center gap-1">
                  <span className="inline-block w-2.5 h-2.5 rounded-full bg-pink-400 border border-white" />
                  Hero
                </span>
                <span className="flex items-center gap-1">
                  <span className="inline-block w-3 h-2 rounded-sm bg-sky-100 border border-sky-400" />
                  Plane
                </span>
                <span className="flex items-center gap-1">
                  <span className="inline-block w-2.5 h-2.5 rounded-full bg-orange-400 border border-white" />
                  Heli
                </span>
                <span className="flex items-center gap-1">
                  <span className="inline-block w-3 h-2 rounded-sm bg-sky-500 border border-yellow-200" />
                  Phewa Boat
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
                  Police
                </span>
                <span className="flex items-center gap-1">
                  <span className="inline-block w-3 h-2 rounded-sm bg-emerald-700 border border-yellow-300" />
                  Bank
                </span>
                <span className="flex items-center gap-1">
                  <span className="inline-block w-3 h-2 rounded-sm bg-red-800 border border-orange-400" />
                  Weapon Shop
                </span>
                <span className="flex items-center gap-1">
                  <span className="inline-block w-2 h-2 rounded-full bg-rose-400" />
                  Angry Local
                </span>
              </div>
              <span className="hidden sm:inline text-cyan-300/90 text-[10px]">
                🏙️ Kathmandu · ⛵ Pokhara · 🏯 Bhaktapur · 🦏 Chitwan · 🏔️ Nagarkot
              </span>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

