import React, { useMemo, useState } from 'react';
import {
  Building2,
  Factory,
  FilterX,
  Loader2,
  MapPin,
  Plus,
  Search,
  Tv,
  UserPlus,
} from 'lucide-react';
import {
  BusinessType,
  Technician,
  Ticket,
  TicketStatusItem,
} from '../types/service';
import { PriorityLabel, StatusLabel } from './StatusText';

interface OverviewDashboardProps {
  tickets: Ticket[];
  technicians: Technician[];
  statuses: TicketStatusItem[];
  loading: boolean;
  updatingId: string | null;
  onOpenNewTicket: () => void;
  onSelectTicket: (ticket: Ticket) => void;
  onQuickStatusChange: (ticket: Ticket, nextStatus: string) => Promise<void>;
  onQuickAssignTech: (ticket: Ticket, techId: string) => Promise<void>;
  onOpenMapForTicket: (ticket: Ticket) => void;
}

export const OverviewDashboard: React.FC<OverviewDashboardProps> = ({
  tickets,
  technicians,
  statuses,
  loading,
  updatingId,
  onOpenNewTicket,
  onSelectTicket,
  onQuickStatusChange,
  onQuickAssignTech,
  onOpenMapForTicket,
}) => {
  const [businessFilter, setBusinessFilter] = useState<string>('ALL');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');

  const kpi = useMemo(() => {
    const total = tickets.length;
    const completed = tickets.filter((t) => t.status_code === 'COMPLETED').length;
    const active = tickets.filter((t) => t.status_code !== 'COMPLETED').length;
    const urgent = tickets.filter(
      (t) => t.priority === 'urgent' && t.status_code !== 'COMPLETED'
    ).length;
    const availableTechs = technicians.filter((t) => t.status === 'available').length;
    const completionRate = total > 0 ? Math.round((completed / total) * 100) : 0;
    return { total, completed, active, urgent, availableTechs, completionRate };
  }, [tickets, technicians]);

  const verticalCounts = useMemo(() => {
    return [
      {
        type: BusinessType.CONDO,
        label: 'นิติบุคคลอาคารชุด',
        icon: <Building2 className="w-4 h-4 text-blue-600" />,
        count: tickets.filter((t) => t.business_type === BusinessType.CONDO).length,
        open: tickets.filter(
          (t) => t.business_type === BusinessType.CONDO && t.status_code !== 'COMPLETED'
        ).length,
      },
      {
        type: BusinessType.APPLIANCE,
        label: 'ศูนย์บริการเครื่องใช้ไฟฟ้า',
        icon: <Tv className="w-4 h-4 text-blue-600" />,
        count: tickets.filter((t) => t.business_type === BusinessType.APPLIANCE).length,
        open: tickets.filter(
          (t) => t.business_type === BusinessType.APPLIANCE && t.status_code !== 'COMPLETED'
        ).length,
      },
      {
        type: BusinessType.FACTORY,
        label: 'บริการซ่อมบำรุงโรงงาน',
        icon: <Factory className="w-4 h-4 text-blue-600" />,
        count: tickets.filter((t) => t.business_type === BusinessType.FACTORY).length,
        open: tickets.filter(
          (t) => t.business_type === BusinessType.FACTORY && t.status_code !== 'COMPLETED'
        ).length,
      },
    ];
  }, [tickets]);

  const filteredTickets = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return tickets.filter((t) => {
      if (businessFilter !== 'ALL' && t.business_type !== businessFilter) return false;
      if (statusFilter !== 'ALL' && t.status_code !== statusFilter) return false;
      if (!q) return true;
      return (
        t.ticket_code.toLowerCase().includes(q) ||
        t.title.toLowerCase().includes(q) ||
        t.customer_name.toLowerCase().includes(q) ||
        t.location_name.toLowerCase().includes(q)
      );
    });
  }, [tickets, businessFilter, statusFilter, searchQuery]);

  const handleResetFilters = () => {
    setBusinessFilter('ALL');
    setStatusFilter('ALL');
    setSearchQuery('');
  };

  const hasFilters = businessFilter !== 'ALL' || statusFilter !== 'ALL' || searchQuery !== '';

  return (
    <div className="space-y-6">
      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500">ใบแจ้งซ่อมทั้งหมด</div>
          <div className="mt-1.5 flex items-baseline justify-between gap-2">
            <span className="text-2xl font-semibold text-slate-900 tabular-nums">
              {kpi.total}
            </span>
            <span className="text-xs text-slate-500 tabular-nums">
              เร่งด่วน {kpi.urgent} งาน
            </span>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500">งานค้างดำเนินการ</div>
          <div className="mt-1.5 flex items-baseline justify-between gap-2">
            <span className="text-2xl font-semibold text-amber-700 tabular-nums">
              {kpi.active}
            </span>
            <span className="text-xs text-slate-500">กำลังติดตามหน้างาน</span>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500">ช่างภาคสนามพร้อมรับงาน</div>
          <div className="mt-1.5 flex items-baseline justify-between gap-2">
            <span className="text-2xl font-semibold text-blue-700 tabular-nums">
              {kpi.availableTechs}/{technicians.length}
            </span>
            <span className="text-xs text-slate-500">ออนไลน์ GPS</span>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500">อัตราปิดงานสำเร็จ</div>
          <div className="mt-1.5 flex items-baseline justify-between gap-2">
            <span className="text-2xl font-semibold text-emerald-700 tabular-nums">
              {kpi.completionRate}%
            </span>
            <span className="text-xs text-slate-500 tabular-nums">
              ปิดแล้ว {kpi.completed} งาน
            </span>
          </div>
        </div>
      </div>

      {/* Business Vertical Breakdown */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {verticalCounts.map((v) => {
          const isSelected = businessFilter === v.type;
          return (
            <button
              key={v.type}
              type="button"
              onClick={() =>
                setBusinessFilter((prev) => (prev === v.type ? 'ALL' : v.type))
              }
              className={`text-left p-4 rounded-xl border transition-colors ${
                isSelected
                  ? 'bg-blue-50/70 border-blue-400'
                  : 'bg-white border-slate-200 hover:border-slate-300'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-2 text-sm font-medium text-slate-900">
                  {v.icon}
                  {v.label}
                </span>
                <span className="text-lg font-semibold text-slate-900 tabular-nums">
                  {v.count}
                </span>
              </div>
              <div className="mt-1.5 flex items-center gap-2 text-xs text-slate-500">
                <span className="tabular-nums">กำลังซ่อม {v.open} งาน</span>
                <span aria-hidden="true">·</span>
                <span>คลิกเพื่อกรอง</span>
              </div>
            </button>
          );
        })}
      </div>

      {/* Filter & Search Toolbar */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="p-4 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2 flex-1">
            <div className="relative flex-1 min-w-[220px] max-w-sm">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="ค้นหาเลขที่งาน, อาการ, ลูกค้า, สถานที่..."
                className="w-full pl-9 pr-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
              />
            </div>

            <select
              value={businessFilter}
              onChange={(e) => setBusinessFilter(e.target.value)}
              aria-label="กรองตามประเภทธุรกิจ"
              className="px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white text-slate-700 focus:outline-none focus:border-blue-500"
            >
              <option value="ALL">ทุกประเภทธุรกิจ</option>
              <option value={BusinessType.CONDO}>{BusinessType.CONDO}</option>
              <option value={BusinessType.APPLIANCE}>{BusinessType.APPLIANCE}</option>
              <option value={BusinessType.FACTORY}>{BusinessType.FACTORY}</option>
            </select>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              aria-label="กรองตามสถานะงาน"
              className="px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white text-slate-700 focus:outline-none focus:border-blue-500"
            >
              <option value="ALL">ทุกสถานะงาน</option>
              {statuses.map((st) => (
                <option key={st.status_code} value={st.status_code}>
                  {st.status_name_th}
                </option>
              ))}
            </select>

            {hasFilters && (
              <button
                type="button"
                onClick={handleResetFilters}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-600 hover:text-slate-900 bg-slate-100 hover:bg-slate-200/70 rounded-lg transition-colors whitespace-nowrap"
              >
                <FilterX className="w-3.5 h-3.5" />
                ล้างตัวกรอง
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={onOpenNewTicket}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            สร้างใบแจ้งซ่อมใหม่
          </button>
        </div>

        {/* High-Density Data Grid */}
        {loading ? (
          <div className="p-8 space-y-3">
            {[1, 2, 3, 4].map((row) => (
              <div
                key={row}
                className="h-12 rounded-lg bg-slate-100 animate-pulse"
              />
            ))}
          </div>
        ) : filteredTickets.length === 0 ? (
          <div className="p-12 text-center space-y-3">
            <p className="text-sm font-medium text-slate-700">
              ไม่พบรายการแจ้งซ่อมที่ตรงกับเงื่อนไขการค้นหา
            </p>
            <p className="text-xs text-slate-500">
              ลองล้างตัวกรองเพื่อดูงานทั้งหมด หรือสร้างใบแจ้งซ่อมใหม่เข้าสู่ระบบ
            </p>
            <div className="flex items-center justify-center gap-3 pt-1">
              {hasFilters && (
                <button
                  type="button"
                  onClick={handleResetFilters}
                  className="px-4 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors"
                >
                  ล้างค่าตัวกรอง
                </button>
              )}
              <button
                type="button"
                onClick={onOpenNewTicket}
                className="px-4 py-2 text-xs font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors"
              >
                แจ้งซ่อมใหม่
              </button>
            </div>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                  <th className="py-3 px-4 whitespace-nowrap">เลขที่ / ช่องทาง</th>
                  <th className="py-3 px-4">หัวข้องานซ่อม & สถานที่</th>
                  <th className="py-3 px-4 whitespace-nowrap">ความเร่งด่วน</th>
                  <th className="py-3 px-4 whitespace-nowrap">ช่างผู้รับผิดชอบ</th>
                  <th className="py-3 px-4 whitespace-nowrap">สถานะ (แจ้งเตือน LINE)</th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">จัดการ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-sm">
                {filteredTickets.map((ticket) => {
                  const isBusy = updatingId === ticket.id;
                  return (
                    <tr
                      key={ticket.id}
                      className="hover:bg-slate-50/80 transition-colors"
                    >
                      <td className="py-3 px-4 align-top whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => onSelectTicket(ticket)}
                          className="font-mono text-xs font-semibold text-blue-700 hover:underline"
                        >
                          {ticket.ticket_code}
                        </button>
                        <div className="text-xs text-slate-500 mt-0.5">
                          {ticket.source_channel === 'LINE_LIFF'
                            ? 'LINE LIFF'
                            : 'Web Portal'}
                        </div>
                      </td>

                      <td className="py-3 px-4 align-top max-w-md">
                        <button
                          type="button"
                          onClick={() => onSelectTicket(ticket)}
                          className="text-left font-medium text-slate-900 hover:text-blue-700 transition-colors line-clamp-1"
                        >
                          {ticket.title}
                        </button>
                        <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
                          <span className="text-slate-700">{ticket.customer_name}</span>
                          <span aria-hidden="true">·</span>
                          <span>{ticket.business_type}</span>
                          <span aria-hidden="true">·</span>
                          <span className="truncate max-w-[200px]">
                            {ticket.location_name}
                          </span>
                        </div>
                      </td>

                      <td className="py-3 px-4 align-top whitespace-nowrap">
                        <PriorityLabel priority={ticket.priority} />
                      </td>

                      <td className="py-3 px-4 align-top whitespace-nowrap">
                        <div className="flex items-center gap-1.5">
                          <UserPlus className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                          <select
                            disabled={isBusy}
                            value={ticket.technician_id || ''}
                            onChange={(e) =>
                              onQuickAssignTech(ticket, e.target.value)
                            }
                            aria-label={`มอบหมายช่างสำหรับ ${ticket.ticket_code}`}
                            className="text-xs border border-slate-200 rounded-md px-2 py-1 bg-white text-slate-700 focus:outline-none focus:border-blue-500 disabled:opacity-60"
                          >
                            <option value="">-- ยังไม่ระบุช่าง --</option>
                            {technicians.map((tech) => (
                              <option key={tech.id} value={tech.id}>
                                {tech.full_name}
                              </option>
                            ))}
                          </select>
                        </div>
                      </td>

                      <td className="py-3 px-4 align-top whitespace-nowrap">
                        <div className="flex items-center gap-2">
                          <StatusLabel
                            statusCode={ticket.status_code}
                            statuses={statuses}
                          />
                          {isBusy ? (
                            <Loader2 className="w-3.5 h-3.5 text-blue-600 animate-spin" />
                          ) : (
                            <select
                              value={ticket.status_code}
                              onChange={(e) =>
                                onQuickStatusChange(ticket, e.target.value)
                              }
                              aria-label={`เปลี่ยนสถานะ ${ticket.ticket_code}`}
                              className="text-xs border border-slate-200 rounded-md px-1.5 py-1 bg-white text-slate-600 focus:outline-none focus:border-blue-500"
                            >
                              {statuses.map((st) => (
                                <option key={st.status_code} value={st.status_code}>
                                  {st.status_name_th}
                                </option>
                              ))}
                            </select>
                          )}
                        </div>
                      </td>

                      <td className="py-3 px-4 align-top text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => onOpenMapForTicket(ticket)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200/80 rounded-md transition-colors"
                          >
                            <MapPin className="w-3.5 h-3.5 text-blue-600" />
                            GPS
                          </button>
                          <button
                            type="button"
                            onClick={() => onSelectTicket(ticket)}
                            className="px-2.5 py-1.5 text-xs font-medium text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-md transition-colors"
                          >
                            รายละเอียด
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
