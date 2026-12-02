import React, { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import {
  CheckCircle2,
  ExternalLink,
  Loader2,
  MapPin,
  Navigation,
  Phone,
  Route,
  Wrench,
} from 'lucide-react';
import { Technician, Ticket, TicketStatusItem } from '../types/service';
import {
  buildGoogleMapsNavUrl,
  calculateDistanceKm,
  estimateTravelMinutes,
} from '../utils/geo';
import { SafeImage } from './SafeImage';
import { ImageUploader } from './ImageUploader';
import { PriorityLabel, StatusLabel } from './StatusText';

interface FieldServiceMapViewProps {
  tickets: Ticket[];
  technicians: Technician[];
  statuses: TicketStatusItem[];
  selectedTicketId: string | null;
  onSelectTicketId: (id: string) => void;
  updatingId: string | null;
  onUpdateFieldJob: (
    ticket: Ticket,
    updates: Partial<Ticket>,
    notifyCustomer: boolean
  ) => Promise<void>;
}

export const FieldServiceMapView: React.FC<FieldServiceMapViewProps> = ({
  tickets,
  technicians,
  statuses,
  selectedTicketId,
  onSelectTicketId,
  updatingId,
  onUpdateFieldJob,
}) => {
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);
  const [tileError, setTileError] = useState(false);

  const activeTickets = useMemo(() => {
    return [...tickets].sort((a, b) => {
      if (a.status_code === 'COMPLETED' && b.status_code !== 'COMPLETED') return 1;
      if (a.status_code !== 'COMPLETED' && b.status_code === 'COMPLETED') return -1;
      return 0;
    });
  }, [tickets]);

  const selectedTicket = useMemo(() => {
    return (
      activeTickets.find((t) => t.id === selectedTicketId) ||
      activeTickets[0] ||
      null
    );
  }, [activeTickets, selectedTicketId]);

  const assignedTech = useMemo(() => {
    if (!selectedTicket?.technician_id) return null;
    return technicians.find((t) => t.id === selectedTicket.technician_id) || null;
  }, [selectedTicket, technicians]);

  const [notesDraft, setNotesDraft] = useState('');
  const [afterPhotoDraft, setAfterPhotoDraft] = useState('');

  useEffect(() => {
    if (selectedTicket) {
      setNotesDraft(selectedTicket.resolution_notes || '');
      setAfterPhotoDraft(selectedTicket.after_photo_url || '');
    }
  }, [selectedTicket]);

  const routeMetrics = useMemo(() => {
    if (!selectedTicket || !assignedTech) return null;
    const distanceKm = calculateDistanceKm(
      assignedTech.current_lat,
      assignedTech.current_lng,
      selectedTicket.latitude,
      selectedTicket.longitude
    );
    const etaMinutes = estimateTravelMinutes(distanceKm);
    return { distanceKm, etaMinutes };
  }, [selectedTicket, assignedTech]);

  // Initialize Leaflet Map once
  useEffect(() => {
    if (!mapContainerRef.current || mapInstanceRef.current) return;

    const map = L.map(mapContainerRef.current, {
      center: [13.745, 100.565],
      zoom: 12,
      zoomControl: true,
    });

    const tileLayer = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    });

    tileLayer.on('tileerror', () => {
      setTileError(true);
    });
    tileLayer.on('tileload', () => {
      setTileError(false);
    });

    tileLayer.addTo(map);
    const group = L.layerGroup().addTo(map);

    mapInstanceRef.current = map;
    layerGroupRef.current = group;

    return () => {
      map.remove();
      mapInstanceRef.current = null;
      layerGroupRef.current = null;
    };
  }, []);

  // Sync markers and GPS route polyline
  useEffect(() => {
    const map = mapInstanceRef.current;
    const group = layerGroupRef.current;
    if (!map || !group) return;

    group.clearLayers();

    // Render Ticket Markers
    activeTickets.forEach((ticket) => {
      const isSelected = selectedTicket?.id === ticket.id;
      const color =
        ticket.status_code === 'COMPLETED'
          ? '#16a34a'
          : ticket.priority === 'urgent'
          ? '#dc2626'
          : '#2563eb';

      const icon = L.divIcon({
        className: 'custom-ticket-pin',
        html: `<div style="display:flex;align-items:center;justify-content:center;width:${
          isSelected ? 34 : 26
        }px;height:${isSelected ? 34 : 26}px;border-radius:9999px;background:${color};color:#fff;border:2.5px solid #fff;box-shadow:0 2px 8px rgba(15,23,42,0.35);font-family:Kanit,sans-serif;font-size:11px;font-weight:600;">${
          ticket.ticket_code.slice(-3)
        }</div>`,
        iconSize: [isSelected ? 34 : 26, isSelected ? 34 : 26],
        iconAnchor: [isSelected ? 17 : 13, isSelected ? 17 : 13],
      });

      const marker = L.marker([ticket.latitude, ticket.longitude], { icon });
      marker.bindPopup(
        `<div style="font-family:Kanit,sans-serif;min-width:170px;">
          <div style="font-weight:600;color:#0f172a;">${ticket.ticket_code}</div>
          <div style="font-size:12px;color:#334155;margin-top:2px;">${ticket.title}</div>
          <div style="font-size:11px;color:#64748b;margin-top:2px;">${ticket.location_name}</div>
        </div>`
      );
      marker.on('click', () => {
        onSelectTicketId(ticket.id);
      });
      marker.addTo(group);
    });

    // Render Technician Markers
    technicians.forEach((tech) => {
      const isAssignedToSelected = assignedTech?.id === tech.id;
      const icon = L.divIcon({
        className: 'custom-tech-pin',
        html: `<div style="display:flex;align-items:center;gap:4px;padding:3px 8px;border-radius:8px;background:${
          isAssignedToSelected ? '#0f172a' : '#334155'
        };color:#fff;border:2px solid #fff;box-shadow:0 2px 8px rgba(15,23,42,0.35);font-family:Kanit,sans-serif;font-size:11px;font-weight:500;white-space:nowrap;">ช่าง: ${
          tech.full_name.split(' ')[0]
        }</div>`,
        iconSize: [88, 24],
        iconAnchor: [44, 12],
      });

      const marker = L.marker([tech.current_lat, tech.current_lng], { icon });
      marker.bindPopup(
        `<div style="font-family:Kanit,sans-serif;">
          <div style="font-weight:600;">${tech.full_name} (${tech.tech_code})</div>
          <div style="font-size:12px;color:#475569;">${tech.specialty}</div>
          <div style="font-size:11px;color:#64748b;">โทร: ${tech.phone}</div>
        </div>`
      );
      marker.addTo(group);
    });

    // Draw GPS route line between assigned tech & selected ticket
    if (selectedTicket && assignedTech) {
      const routeLine = L.polyline(
        [
          [assignedTech.current_lat, assignedTech.current_lng],
          [selectedTicket.latitude, selectedTicket.longitude],
        ],
        {
          color: '#2563eb',
          weight: 3.5,
          dashArray: '8, 8',
          opacity: 0.85,
        }
      );
      routeLine.addTo(group);

      const bounds = L.latLngBounds([
        [assignedTech.current_lat, assignedTech.current_lng],
        [selectedTicket.latitude, selectedTicket.longitude],
      ]);
      map.fitBounds(bounds, { padding: [55, 55], maxZoom: 14 });
    } else if (selectedTicket) {
      map.setView([selectedTicket.latitude, selectedTicket.longitude], 13);
    }
  }, [activeTickets, technicians, selectedTicket, assignedTech, onSelectTicketId]);

  const isBusy = selectedTicket ? updatingId === selectedTicket.id : false;

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-stretch">
      {/* Left Queue: Field Technician Jobs */}
      <div className="xl:col-span-4 bg-white border border-slate-200 rounded-xl flex flex-col overflow-hidden">
        <div className="p-4 border-b border-slate-200 flex items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              คิวงานช่างภาคสนาม
            </h2>
            <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
              ทั้งหมด {activeTickets.length} จุดหมาย GPS
            </p>
          </div>
          <Wrench className="w-4 h-4 text-slate-400" />
        </div>

        <div className="divide-y divide-slate-200 overflow-y-auto max-h-[580px]">
          {activeTickets.map((ticket) => {
            const tech = technicians.find((t) => t.id === ticket.technician_id);
            const isSelected = selectedTicket?.id === ticket.id;
            const dist = tech
              ? calculateDistanceKm(
                  tech.current_lat,
                  tech.current_lng,
                  ticket.latitude,
                  ticket.longitude
                )
              : null;

            return (
              <button
                key={ticket.id}
                type="button"
                onClick={() => onSelectTicketId(ticket.id)}
                className={`w-full text-left p-4 transition-colors ${
                  isSelected ? 'bg-blue-50/70' : 'hover:bg-slate-50'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-xs font-semibold text-blue-700">
                    {ticket.ticket_code}
                  </span>
                  <StatusLabel statusCode={ticket.status_code} statuses={statuses} />
                </div>
                <div className="mt-1 text-sm font-medium text-slate-900 line-clamp-1">
                  {ticket.title}
                </div>
                <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
                  <span className="truncate max-w-[180px]">{ticket.location_name}</span>
                  <span aria-hidden="true">·</span>
                  <PriorityLabel priority={ticket.priority} />
                </div>
                <div className="mt-2 flex items-center justify-between text-xs text-slate-600">
                  <span>{tech ? `ช่าง: ${tech.full_name}` : 'ยังไม่ระบุช่าง'}</span>
                  {dist !== null && (
                    <span className="font-mono tabular-nums text-blue-700">
                      {dist} กม.
                    </span>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Right Workspace: Interactive GPS Map + Field Execution Panel */}
      <div className="xl:col-span-8 space-y-5">
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="p-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Navigation className="w-4 h-4 text-blue-600" />
              <h2 className="text-base font-semibold text-slate-900">
                แผนที่นำทาง GPS Map View
              </h2>
            </div>

            {selectedTicket && (
              <div className="flex flex-wrap items-center gap-3 text-xs">
                {routeMetrics && (
                  <span className="inline-flex items-center gap-1.5 text-slate-700 tabular-nums">
                    <Route className="w-3.5 h-3.5 text-blue-600" />
                    ระยะทาง {routeMetrics.distanceKm} กม. · ประมาณ{' '}
                    {routeMetrics.etaMinutes} นาที
                  </span>
                )}
                <a
                  href={buildGoogleMapsNavUrl(
                    selectedTicket.latitude,
                    selectedTicket.longitude
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors whitespace-nowrap"
                >
                  เปิดนำทาง Google Maps
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
            )}
          </div>

          <div className="relative h-[340px] w-full bg-slate-100">
            <div ref={mapContainerRef} className="h-full w-full" />
            {tileError && (
              <div className="absolute bottom-3 left-3 right-3 z-20 bg-white/95 border border-amber-300 text-amber-800 px-3 py-2 rounded-lg text-xs">
                ไม่สามารถโหลดภาพแผนที่พื้นหลังได้ชั่วคราว แต่พิกัด GPS และเส้นทางนำทางยังคงทำงานปกติ
              </div>
            )}
          </div>
        </div>

        {/* Selected Field Job Controls */}
        {selectedTicket ? (
          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-5">
            <div className="flex flex-col md:flex-row md:items-start justify-between gap-4 border-b border-slate-200 pb-4">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                  <span className="font-mono font-semibold text-blue-700">
                    {selectedTicket.ticket_code}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{selectedTicket.business_type}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">
                    {selectedTicket.latitude.toFixed(4)},{' '}
                    {selectedTicket.longitude.toFixed(4)}
                  </span>
                </div>
                <h3 className="text-lg font-semibold text-slate-900">
                  {selectedTicket.title}
                </h3>
                <p className="text-sm text-slate-600">{selectedTicket.description}</p>
                <div className="pt-1 flex flex-wrap items-center gap-3 text-xs text-slate-600">
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5 text-slate-400" />
                    {selectedTicket.location_name} — {selectedTicket.address}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Phone className="w-3.5 h-3.5 text-slate-400" />
                    {selectedTicket.customer_name} ({selectedTicket.customer_phone})
                  </span>
                </div>
              </div>

              {assignedTech && (
                <div className="flex items-center gap-3 bg-slate-50 border border-slate-200 rounded-lg p-3 shrink-0">
                  <div className="w-11 h-11 rounded-full overflow-hidden shrink-0">
                    <SafeImage
                      src={assignedTech.avatar_url}
                      alt={assignedTech.full_name}
                      className="w-11 h-11 object-cover rounded-full"
                      compact
                    />
                  </div>
                  <div>
                    <div className="text-sm font-medium text-slate-900">
                      {assignedTech.full_name}
                    </div>
                    <div className="text-xs text-slate-500">
                      {assignedTech.specialty}
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Field Technician Quick Status Buttons (Auto-notify LINE) */}
            <div className="space-y-2">
              <div className="text-xs font-medium text-slate-600">
                อัปเดตสถานะหน้างาน (ส่งแจ้งเตือนเข้า LINE ลูกค้าอัตโนมัติ)
              </div>
              <div className="flex flex-wrap gap-2">
                {statuses
                  .filter((st) =>
                    [
                      'ASSIGNED',
                      'TRAVELING',
                      'IN_PROGRESS',
                      'WAITING_PARTS',
                      'COMPLETED',
                    ].includes(st.status_code)
                  )
                  .map((st) => {
                    const active = selectedTicket.status_code === st.status_code;
                    return (
                      <button
                        key={st.status_code}
                        type="button"
                        disabled={isBusy}
                        onClick={() =>
                          onUpdateFieldJob(
                            selectedTicket,
                            { status_code: st.status_code },
                            true
                          )
                        }
                        className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap disabled:opacity-60 ${
                          active
                            ? 'bg-blue-600 text-white border-blue-600'
                            : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                        }`}
                      >
                        {isBusy && active && (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        )}
                        {st.status_name_th}
                      </button>
                    );
                  })}
              </div>
            </div>

            {/* Before & After Photos + Field Notes */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <label className="block text-sm font-medium text-slate-700">
                  ภาพอาการแจ้งซ่อมจากหน้างาน (Before)
                </label>
                <SafeImage
                  src={selectedTicket.photo_url}
                  alt={`ภาพหน้างาน ${selectedTicket.ticket_code}`}
                  className="w-full h-40 object-cover rounded-lg"
                  fallbackText="ไม่สามารถโหลดรูปภาพหน้างานได้"
                />
              </div>

              <ImageUploader
                label="อัปโหลดภาพหลังซ่อมเสร็จ (After — บีบอัดอัตโนมัติ)"
                value={afterPhotoDraft}
                onChange={setAfterPhotoDraft}
                folderPrefix="after-repair"
              />
            </div>

            <div className="space-y-2">
              <label className="block text-sm font-medium text-slate-700">
                บันทึกการซ่อม / รายการอะไหล่ที่เปลี่ยน
              </label>
              <textarea
                rows={2}
                value={notesDraft}
                onChange={(e) => setNotesDraft(e.target.value)}
                placeholder="ระบุรายละเอียดการตรวจเช็ค อะไหล่ที่ใช้ หรือข้อแนะนำเพิ่มเติมให้ลูกค้า..."
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
              />
              <div className="flex items-center justify-end gap-3 pt-1">
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() =>
                    onUpdateFieldJob(
                      selectedTicket,
                      {
                        resolution_notes: notesDraft,
                        after_photo_url: afterPhotoDraft,
                      },
                      false
                    )
                  }
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors disabled:opacity-60"
                >
                  {isBusy && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  บันทึกข้อมูลหน้างาน
                </button>
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() =>
                    onUpdateFieldJob(
                      selectedTicket,
                      {
                        status_code: 'COMPLETED',
                        resolution_notes: notesDraft,
                        after_photo_url: afterPhotoDraft,
                      },
                      true
                    )
                  }
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg transition-colors disabled:opacity-60"
                >
                  {isBusy ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <CheckCircle2 className="w-3.5 h-3.5" />
                  )}
                  ปิดงานซ่อม & แจ้งผล LINE ลูกค้า
                </button>
              </div>
            </div>
          </div>
        ) : (
          <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-sm text-slate-500">
            ยังไม่มีงานแจ้งซ่อมในคิวภาคสนาม
          </div>
        )}
      </div>
    </div>
  );
};
