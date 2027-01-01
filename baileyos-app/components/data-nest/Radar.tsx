'use client';

export type RadarBlip = {
  id: string;
  layer: string;
  bearing: number;
  distanceKm: number;
};

export type RadarZone = {
  id: string;
  layer: string;
  title: string;
  summary: string;
};

export type RadarLayer = {
  id: string;
  label: string;
  color: string;
};

export const RADAR_LAYERS: RadarLayer[] = [
  { id: 'quakes', label: 'USGS quakes', color: '#22d3ee' },
  { id: 'nws', label: 'NWS alerts', color: '#fbbf24' },
  { id: 'amber', label: 'AMBER', color: '#fde047' },
  { id: 'silver', label: 'Silver', color: '#e2e8f0' },
  { id: 'roads', label: 'CDOT roads', color: '#fb923c' },
  { id: 'eonet', label: 'NASA EONET', color: '#f87171' },
  { id: 'wfigs', label: 'WFIGS fires', color: '#fb7185' },
];

const COLOR = Object.fromEntries(RADAR_LAYERS.map((layer) => [layer.id, layer.color]));

export function Radar({
  blips,
  zones,
  layers,
  onToggle,
  spaceWeather,
  feedNotes,
}: {
  blips: RadarBlip[];
  zones: RadarZone[];
  layers: Record<string, boolean>;
  onToggle: (id: string) => void;
  spaceWeather: { available: boolean; text: string } | null;
  feedNotes: string[];
}) {
  const visible = blips.filter((blip) => layers[blip.layer] !== false);
  return (
    <figure className="relative overflow-hidden rounded-3xl border border-cyan-400/30 bg-[#07111f] p-3">
      <figcaption className="flex items-center justify-between text-xs font-semibold uppercase tracking-widest text-cyan-200">
        <span>Live hazards</span>
        <span className="rounded-full border border-cyan-300/50 px-2 py-1 text-cyan-100">Live feeds</span>
      </figcaption>
      {spaceWeather && (
        <p className="mt-2 inline-flex rounded-full border border-violet-300/40 px-3 py-1 text-xs text-violet-100">
          Space weather: {spaceWeather.available ? spaceWeather.text : 'unavailable'}
        </p>
      )}
      <div className="mt-3 flex flex-wrap gap-2">
        {RADAR_LAYERS.map((layer) => (
          <button
            key={layer.id}
            type="button"
            aria-pressed={layers[layer.id] !== false}
            className={`min-h-11 rounded-full px-3 text-xs ${layers[layer.id] !== false ? 'bg-cyan-900 text-cyan-100' : 'border border-slate-700 text-slate-400'}`}
            onClick={() => onToggle(layer.id)}
          >
            <span className="mr-2 inline-block h-2 w-2 rounded-full" style={{ background: layer.color }} />
            {layer.label}
          </button>
        ))}
      </div>
      <div className="relative mx-auto mt-3 h-64 w-64">
        <svg viewBox="0 0 100 100" className="h-full w-full">
          {[18, 32, 46].map((r) => <circle key={r} cx="50" cy="50" r={r} fill="none" stroke="#155e75" strokeWidth="0.4" />)}
          <line x1="50" y1="4" x2="50" y2="96" stroke="#155e75" strokeWidth="0.3" />
          <line x1="4" y1="50" x2="96" y2="50" stroke="#155e75" strokeWidth="0.3" />
          {visible.map((blip) => {
            const rad = (blip.bearing - 90) * Math.PI / 180;
            const reach = Math.min(44, 8 + blip.distanceKm / 4);
            return <circle key={blip.id} cx={50 + Math.cos(rad) * reach} cy={50 + Math.sin(rad) * reach} r="1.8" fill={COLOR[blip.layer] || '#22d3ee'} />;
          })}
        </svg>
      </div>
      <ul className="mt-2 flex flex-wrap gap-3 text-xs text-slate-300">
        {RADAR_LAYERS.map((layer) => (
          <li key={layer.id} className="inline-flex items-center gap-1">
            <span className="inline-block h-2 w-2 rounded-full" style={{ background: layer.color }} />
            {layer.label}
          </li>
        ))}
      </ul>
      <p className="mt-2 text-sm text-slate-300">
        {visible.length
          ? 'Dots are published hazards relative to this phone. Color marks the feed.'
          : 'No plotted hazards in this area. This is not an all-clear.'}
      </p>
      {zones.length > 0 && (
        <div className="mt-3">
          <p className="text-xs font-semibold uppercase tracking-widest text-cyan-200">Zone alerts with no map point</p>
          <ul className="mt-2 space-y-2 text-sm text-slate-200">
            {zones.filter((zone) => layers[zone.layer] !== false).map((zone) => (
              <li key={zone.id}>{zone.title}{zone.summary ? `: ${zone.summary}` : ''}</li>
            ))}
          </ul>
        </div>
      )}
      {feedNotes.length > 0 && (
        <ul className="mt-3 space-y-1 text-xs text-amber-100">
          {feedNotes.map((note) => <li key={note}>{note}</li>)}
        </ul>
      )}
    </figure>
  );
}
