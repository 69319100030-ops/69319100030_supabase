import React from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Navigation,
  PackageX,
  UserCheck,
  Wrench,
} from 'lucide-react';
import { TicketPriority, TicketStatusItem } from '../types/service';

export const StatusLabel: React.FC<{
  statusCode: string;
  statuses: TicketStatusItem[];
}> = ({ statusCode, statuses }) => {
  const matched = statuses.find((s) => s.status_code === statusCode);
  const label = matched?.status_name_th || statusCode;

  const getIconAndClass = () => {
    switch (statusCode) {
      case 'NEW':
        return {
          icon: <Clock className="w-3.5 h-3.5 shrink-0" />,
          textClass: 'text-blue-700',
        };
      case 'ASSIGNED':
        return {
          icon: <UserCheck className="w-3.5 h-3.5 shrink-0" />,
          textClass: 'text-violet-700',
        };
      case 'TRAVELING':
        return {
          icon: <Navigation className="w-3.5 h-3.5 shrink-0" />,
          textClass: 'text-amber-700',
        };
      case 'IN_PROGRESS':
        return {
          icon: <Wrench className="w-3.5 h-3.5 shrink-0" />,
          textClass: 'text-orange-700',
        };
      case 'WAITING_PARTS':
        return {
          icon: <PackageX className="w-3.5 h-3.5 shrink-0" />,
          textClass: 'text-red-700',
        };
      case 'COMPLETED':
        return {
          icon: <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />,
          textClass: 'text-emerald-700',
        };
      default:
        return {
          icon: <Clock className="w-3.5 h-3.5 shrink-0" />,
          textClass: 'text-slate-700',
        };
    }
  };

  const { icon, textClass } = getIconAndClass();

  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-medium whitespace-nowrap ${textClass}`}>
      {icon}
      <span>{label}</span>
    </span>
  );
};

export const PriorityLabel: React.FC<{ priority: string }> = ({ priority }) => {
  if (priority === TicketPriority.URGENT) {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-medium text-red-700 whitespace-nowrap">
        <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
        <span>เร่งด่วน</span>
      </span>
    );
  }
  if (priority === TicketPriority.LOW) {
    return (
      <span className="text-xs font-normal text-slate-500 whitespace-nowrap">
        ไม่เร่งด่วน
      </span>
    );
  }
  return (
    <span className="text-xs font-medium text-slate-700 whitespace-nowrap">
      ปกติ
    </span>
  );
};
