import { useEffect, useMemo, useState } from 'react';
import { MapContainer, TileLayer, CircleMarker, Popup } from 'react-leaflet';
import { Search, MapPin } from 'lucide-react';
import { mapApi } from '../services/api';
import { StatusBadge, SimulatedBadge } from '../components/StatusBadge';
import { LoadingState, ErrorState } from '../components/LoadingState';
import { RESOURCE_TYPES, URGENCY_LEVELS, formatNumber } from '../utils/formatters';

export function MapPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [search, setSearch] = useState('');
  const [resourceFilter, setResourceFilter] = useState('All');
  const [urgencyFilter, setUrgencyFilter] = useState('All');

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await mapApi.getMapData();
      setData(res);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const filteredNeeds = useMemo(() => {
    if (!data) return [];
    const q = search.toLowerCase();
    return data.needs.filter((n) => {
      if (n.status === 'Rejected') return false;
      if (resourceFilter !== 'All' && n.resourceType !== resourceFilter) return false;
      if (urgencyFilter !== 'All' && n.urgency !== urgencyFilter) return false;
      if (q && !`${n.location} ${n.region} ${n.resourceType}`.toLowerCase().includes(q)) {
        return false;
      }
      return Array.isArray(n.coordinates) && n.coordinates.length === 2;
    });
  }, [data, search, resourceFilter, urgencyFilter]);

  if (loading) return <LoadingState message="Loading interactive relief map..." />;
  if (error) return <ErrorState message={error} onRetry={load} />;

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold text-ink tracking-tight">Interactive Relief Map</h1>
            <SimulatedBadge />
          </div>
          <p className="text-sm text-slate-500 mt-0.5">
            Sample coordinates for verified relief locations, distribution centers, volunteer hubs, and delivery destinations.
          </p>
        </div>
      </div>

      {/* Filters & Legend */}
      <div className="enterprise-card p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3 flex-1">
          <div className="relative min-w-[200px] flex-1 max-w-xs">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search location or region..."
              className="w-full pl-9 pr-3 py-1.5 text-xs bg-surface border border-slate-200 rounded-lg"
            />
          </div>
          <select
            value={resourceFilter}
            onChange={(e) => setResourceFilter(e.target.value)}
            className="px-3 py-1.5 text-xs bg-surface border border-slate-200 rounded-lg"
          >
            <option value="All">All Resources</option>
            {RESOURCE_TYPES.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>
          <select
            value={urgencyFilter}
            onChange={(e) => setUrgencyFilter(e.target.value)}
            className="px-3 py-1.5 text-xs bg-surface border border-slate-200 rounded-lg"
          >
            <option value="All">All Urgencies</option>
            {URGENCY_LEVELS.map((u) => (
              <option key={u} value={u}>
                {u}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-4 text-[11px] font-medium text-slate-600">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-3 rounded-full bg-danger inline-block" /> Critical/High Need
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-3 rounded-full bg-accent inline-block" /> Distribution Center
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-3 rounded-full bg-success inline-block" /> Volunteer Hub
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-3 rounded-full bg-warning inline-block" /> Active Delivery
          </span>
        </div>
      </div>

      {/* Leaflet Map */}
      <div className="enterprise-card overflow-hidden p-2">
        <div className="h-[540px] w-full rounded-xl overflow-hidden">
          <MapContainer
            center={[33.8, 72.5]}
            zoom={6}
            scrollWheelZoom
            className="h-full w-full"
          >
            <TileLayer
              attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
              url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            />

            {/* Distribution Centers */}
            {data.distributionCenters.map((dc) => (
              <CircleMarker
                key={dc.id}
                center={dc.coordinates}
                radius={10}
                pathOptions={{ color: '#101D35', fillColor: '#3987D8', fillOpacity: 0.9, weight: 2 }}
              >
                <Popup>
                  <div className="text-xs space-y-1">
                    <p className="font-bold text-navy">{dc.name}</p>
                    <p className="text-slate-600">Distribution Center • {dc.region}</p>
                    <p>Capacity: {formatNumber(dc.capacity)} units (Simulated)</p>
                  </div>
                </Popup>
              </CircleMarker>
            ))}

            {/* Volunteer Hubs */}
            {data.volunteerHubs.map((vh) => (
              <CircleMarker
                key={vh.id}
                center={vh.coordinates}
                radius={8}
                pathOptions={{ color: '#14532D', fillColor: '#21966B', fillOpacity: 0.9, weight: 2 }}
              >
                <Popup>
                  <div className="text-xs space-y-1">
                    <p className="font-bold text-success">{vh.name}</p>
                    <p className="text-slate-600">Volunteer Hub • {vh.region}</p>
                    <p>Active Team: {vh.activeTeamSize} volunteers (Simulated)</p>
                  </div>
                </Popup>
              </CircleMarker>
            ))}

            {/* Relief Requests */}
            {filteredNeeds.map((n) => (
              <CircleMarker
                key={n.id}
                center={n.coordinates}
                radius={9}
                pathOptions={{
                  color: '#7F1D1D',
                  fillColor: n.urgency === 'Critical' ? '#D94D55' : n.urgency === 'High' ? '#E6A23C' : '#3987D8',
                  fillOpacity: 0.85,
                  weight: 1.5,
                }}
              >
                <Popup>
                  <div className="text-xs space-y-1.5 min-w-[180px]">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-navy">{n.location}</span>
                      <StatusBadge value={n.urgency} />
                    </div>
                    <p className="text-slate-600">{n.region}</p>
                    <p>
                      <strong>{n.resourceType}:</strong> {formatNumber(n.fulfilledQuantity || 0)} /{' '}
                      {formatNumber(n.requiredQuantity)}
                    </p>
                    <p className="text-[11px] text-slate-500">
                      Status: {n.status} ({n.verificationStatus})
                    </p>
                  </div>
                </Popup>
              </CircleMarker>
            ))}

            {/* Active Deliveries */}
            {data.deliveries
              .filter((d) => ['Assigned', 'In Transit'].includes(d.status) && d.coordinates)
              .map((d) => (
                <CircleMarker
                  key={d.id}
                  center={d.coordinates}
                  radius={6}
                  pathOptions={{ color: '#92400E', fillColor: '#E6A23C', fillOpacity: 0.95, weight: 2 }}
                >
                  <Popup>
                    <div className="text-xs space-y-1">
                      <p className="font-bold text-ink flex items-center gap-1">
                        <MapPin className="w-3 h-3 text-warning" /> Delivery {d.id}
                      </p>
                      <p>
                        {d.quantity} {d.resourceType} → {d.destination}
                      </p>
                      <p>Volunteer: {d.volunteerName} ({d.status})</p>
                    </div>
                  </Popup>
                </CircleMarker>
              ))}
          </MapContainer>
        </div>
      </div>
    </div>
  );
}
