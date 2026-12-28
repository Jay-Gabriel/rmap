import type { MapCameraTarget } from '../components/PlaceMap.web';

export interface VietnamRegion {
  id: string;
  label: string;
  target: MapCameraTarget;
}

const hcm: VietnamRegion = { id: "hcm", label: "TP. Hồ Chí Minh", target: { lng: 106.6996, lat: 10.7775, zoom: 14.25 } };
export const initialRegion: VietnamRegion = process.env.EXPO_PUBLIC_GOVAP_PREVIEW === "1"
  ? { id: 'govap', label: 'Gò Vấp · Bản thử', target: { lng: 106.675, lat: 10.8376, zoom: 13.25 } }
  : process.env.EXPO_PUBLIC_OP1_PREVIEW === '1'
  ? { id: 'op1', label: 'Ocean Park 1 · Bản thử', target: { lng: 105.94732, lat: 20.9926, zoom: 13.8 } }
  : hcm;

export const VIETNAM_REGIONS: VietnamRegion[] = [
  { id: 'vn', label: 'Toàn Việt Nam', target: { lng: 106.8, lat: 15.9, zoom: 5.4 } },
  ...(initialRegion.id !== 'hcm' ? [initialRegion] : []),
  hcm,
  { id: 'hanoi', label: 'Hà Nội', target: { lng: 105.8525, lat: 21.0285, zoom: 13.8 } },
  { id: 'danang', label: 'Đà Nẵng', target: { lng: 108.2208, lat: 16.06, zoom: 13.8 } },
  { id: 'haiphong', label: 'Hải Phòng', target: { lng: 106.6881, lat: 20.8449, zoom: 13.5 } },
  { id: 'cantho', label: 'Cần Thơ', target: { lng: 105.7851, lat: 10.0342, zoom: 13.8 } },
  { id: 'hue', label: 'Huế', target: { lng: 107.5909, lat: 16.4637, zoom: 13.8 } },
  { id: 'an-giang', label: 'An Giang', target: { lng: 105.4352, lat: 10.3864, zoom: 13 } },
  { id: 'ba-ria-vung-tau', label: 'Bà Rịa – Vũng Tàu', target: { lng: 107.0843, lat: 10.346, zoom: 13.5 } },
  { id: 'bac-giang', label: 'Bắc Giang', target: { lng: 106.1975, lat: 21.2731, zoom: 13 } },
  { id: 'bac-kan', label: 'Bắc Kạn', target: { lng: 105.8348, lat: 22.147, zoom: 13 } },
  { id: 'bac-lieu', label: 'Bạc Liêu', target: { lng: 105.7244, lat: 9.2941, zoom: 13 } },
  { id: 'bac-ninh', label: 'Bắc Ninh', target: { lng: 106.0763, lat: 21.1861, zoom: 13.5 } },
  { id: 'ben-tre', label: 'Bến Tre', target: { lng: 106.3755, lat: 10.2434, zoom: 13 } },
  { id: 'binh-dinh', label: 'Bình Định (Quy Nhơn)', target: { lng: 109.2197, lat: 13.7829, zoom: 13.5 } },
  { id: 'binh-duong', label: 'Bình Dương', target: { lng: 106.652, lat: 10.9804, zoom: 13.2 } },
  { id: 'binh-phuoc', label: 'Bình Phước', target: { lng: 106.9056, lat: 11.535, zoom: 13 } },
  { id: 'binh-thuan', label: 'Bình Thuận (Phan Thiết)', target: { lng: 108.1021, lat: 10.9289, zoom: 13.5 } },
  { id: 'ca-mau', label: 'Cà Mau', target: { lng: 105.1524, lat: 9.1768, zoom: 13 } },
  { id: 'cao-bang', label: 'Cao Bằng', target: { lng: 106.2579, lat: 22.6657, zoom: 13 } },
  { id: 'dak-lak', label: 'Đắk Lắk (Buôn Ma Thuột)', target: { lng: 108.0378, lat: 12.6667, zoom: 13.5 } },
  { id: 'dak-nong', label: 'Đắk Nông', target: { lng: 107.6907, lat: 12.0033, zoom: 13 } },
  { id: 'dien-bien', label: 'Điện Biên', target: { lng: 103.0169, lat: 21.386, zoom: 13 } },
  { id: 'dong-nai', label: 'Đồng Nai (Biên Hòa)', target: { lng: 106.8243, lat: 10.9574, zoom: 13.2 } },
  { id: 'dong-thap', label: 'Đồng Tháp', target: { lng: 105.6354, lat: 10.4563, zoom: 13 } },
  { id: 'gia-lai', label: 'Gia Lai (Pleiku)', target: { lng: 108.0005, lat: 13.9833, zoom: 13.2 } },
  { id: 'ha-giang', label: 'Hà Giang', target: { lng: 104.9836, lat: 22.8233, zoom: 13 } },
  { id: 'ha-nam', label: 'Hà Nam', target: { lng: 105.9229, lat: 20.5453, zoom: 13 } },
  { id: 'ha-tinh', label: 'Hà Tĩnh', target: { lng: 105.9057, lat: 18.3428, zoom: 13 } },
  { id: 'hai-duong', label: 'Hải Dương', target: { lng: 106.3309, lat: 20.9373, zoom: 13.2 } },
  { id: 'hau-giang', label: 'Hậu Giang', target: { lng: 105.4701, lat: 9.7845, zoom: 13 } },
  { id: 'hoa-binh', label: 'Hòa Bình', target: { lng: 105.3383, lat: 20.8133, zoom: 13 } },
  { id: 'hung-yen', label: 'Hưng Yên', target: { lng: 106.0511, lat: 20.6464, zoom: 13 } },
  { id: 'khanh-hoa', label: 'Khánh Hòa (Nha Trang)', target: { lng: 109.1967, lat: 12.2388, zoom: 13.8 } },
  { id: 'kien-giang', label: 'Kiên Giang (Phú Quốc)', target: { lng: 103.984, lat: 10.227, zoom: 12.5 } },
  { id: 'kon-tum', label: 'Kon Tum', target: { lng: 108.0076, lat: 14.3498, zoom: 13 } },
  { id: 'lai-chau', label: 'Lai Châu', target: { lng: 103.4703, lat: 22.3964, zoom: 13 } },
  { id: 'lam-dong', label: 'Lâm Đồng (Đà Lạt)', target: { lng: 108.4419, lat: 11.9404, zoom: 13.8 } },
  { id: 'lang-son', label: 'Lạng Sơn', target: { lng: 106.7615, lat: 21.8537, zoom: 13 } },
  { id: 'lao-cai', label: 'Lào Cai (Sa Pa)', target: { lng: 103.8438, lat: 22.3364, zoom: 13.5 } },
  { id: 'long-an', label: 'Long An', target: { lng: 106.4133, lat: 10.5359, zoom: 13 } },
  { id: 'nam-dinh', label: 'Nam Định', target: { lng: 106.1621, lat: 20.4388, zoom: 13.2 } },
  { id: 'nghe-an', label: 'Nghệ An (Vinh)', target: { lng: 105.6813, lat: 18.6796, zoom: 13.5 } },
  { id: 'ninh-binh', label: 'Ninh Bình', target: { lng: 105.9745, lat: 20.2506, zoom: 13.2 } },
  { id: 'ninh-thuan', label: 'Ninh Thuận', target: { lng: 108.9886, lat: 11.5643, zoom: 13 } },
  { id: 'phu-tho', label: 'Phú Thọ', target: { lng: 105.4019, lat: 21.3227, zoom: 13 } },
  { id: 'phu-yen', label: 'Phú Yên (Tuy Hòa)', target: { lng: 109.3116, lat: 13.0955, zoom: 13.2 } },
  { id: 'quang-binh', label: 'Quảng Bình', target: { lng: 106.6223, lat: 17.4689, zoom: 13.2 } },
  { id: 'quang-nam', label: 'Quảng Nam (Hội An)', target: { lng: 108.338, lat: 15.8801, zoom: 14 } },
  { id: 'quang-ngai', label: 'Quảng Ngãi', target: { lng: 108.8044, lat: 15.1214, zoom: 13 } },
  { id: 'quang-ninh', label: 'Quảng Ninh (Hạ Long)', target: { lng: 107.0734, lat: 20.9599, zoom: 13.5 } },
  { id: 'quang-tri', label: 'Quảng Trị', target: { lng: 107.1855, lat: 16.8163, zoom: 13 } },
  { id: 'soc-trang', label: 'Sóc Trăng', target: { lng: 105.9739, lat: 9.6025, zoom: 13 } },
  { id: 'son-la', label: 'Sơn La', target: { lng: 103.9188, lat: 21.3256, zoom: 13 } },
  { id: 'tay-ninh', label: 'Tây Ninh', target: { lng: 106.0983, lat: 11.3107, zoom: 13 } },
  { id: 'thai-binh', label: 'Thái Bình', target: { lng: 106.3366, lat: 20.4463, zoom: 13 } },
  { id: 'thai-nguyen', label: 'Thái Nguyên', target: { lng: 105.8482, lat: 21.5672, zoom: 13.2 } },
  { id: 'thanh-hoa', label: 'Thanh Hóa', target: { lng: 105.7852, lat: 19.8067, zoom: 13.2 } },
  { id: 'tien-giang', label: 'Tiền Giang (Mỹ Tho)', target: { lng: 106.3601, lat: 10.36, zoom: 13.2 } },
  { id: 'tra-vinh', label: 'Trà Vinh', target: { lng: 106.3452, lat: 9.9347, zoom: 13 } },
  { id: 'tuyen-quang', label: 'Tuyên Quang', target: { lng: 105.2142, lat: 21.8236, zoom: 13 } },
  { id: 'vinh-long', label: 'Vĩnh Long', target: { lng: 105.9722, lat: 10.2537, zoom: 13 } },
  { id: 'vinh-phuc', label: 'Vĩnh Phúc', target: { lng: 105.6049, lat: 21.3089, zoom: 13 } },
  { id: 'yen-bai', label: 'Yên Bái', target: { lng: 104.871, lat: 21.7168, zoom: 13 } },
];
