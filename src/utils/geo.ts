export function calculateDistanceKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c * 10) / 10;
}

export function estimateTravelMinutes(distanceKm: number): number {
  if (distanceKm <= 0.3) return 5;
  // Average urban Bangkok / industrial zone speed ~24 km/h
  return Math.max(6, Math.round((distanceKm / 24) * 60));
}

export function buildGoogleMapsNavUrl(lat: number, lng: number): string {
  return `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}&travelmode=driving`;
}

export const PRESET_LOCATIONS = [
  {
    name: 'เดอะ ลิฟวิ่ง อโศก คอนโดมิเนียม',
    address: '128 สุขุมวิท 21 แขวงคลองเตยเหนือ เขตวัฒนา กรุงเทพฯ',
    lat: 13.7422,
    lng: 100.5625,
    business_type: 'นิติบุคคลอาคารชุด',
  },
  {
    name: 'นิคมอุตสาหกรรมบางปู โซน C',
    address: '455 หมู่ 4 ถ.สุขุมวิท ต.แพรกษา อ.เมือง จ.สมุทรปราการ',
    lat: 13.5535,
    lng: 100.6435,
    business_type: 'บริการซ่อมบำรุงโรงงาน',
  },
  {
    name: 'หมู่บ้านกลางเมือง ลาดพร้าว-เสนา',
    address: '89/14 ซอยเสนานิคม 1 เขตจตุจักร กรุงเทพฯ',
    lat: 13.8295,
    lng: 100.5831,
    business_type: 'ศูนย์บริการเครื่องใช้ไฟฟ้า',
  },
  {
    name: 'พาร์ค พญาไท เรสซิเดนซ์',
    address: '33 ถ.พญาไท แขวงทุ่งพญาไท เขตราชเทวี กรุงเทพฯ',
    lat: 13.7574,
    lng: 100.5338,
    business_type: 'นิติบุคคลอาคารชุด',
  },
  {
    name: 'นิคมอุตสาหกรรมลาดกระบัง เฟส 3',
    address: '99 ถ.ฉลองกรุง แขวงลำปลาทิว เขตลาดกระบัง กรุงเทพฯ',
    lat: 13.7524,
    lng: 100.7858,
    business_type: 'บริการซ่อมบำรุงโรงงาน',
  },
];
