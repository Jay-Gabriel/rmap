export type AmenityState = 'yes' | 'no' | 'unknown';
export type SaveKind = 'liked' | 'interested';

export interface VideoCard {
  id: string;
  reviewerSlug: string;
  reviewerName: string;
  reviewerHandle: string;
  tiktokUrl: string;
  duration: string;
  note: string;
  postedAt: string;
}

export interface Place {
  id: string;
  name: string;
  brandName: string;
  branchLabel: string;
  category: 'cafe' | 'restaurant' | 'fast_food';
  area: string;
  address: string;
  lat: number;
  lng: number;
  mapsQuery: string;
  directionsEnabled: boolean;
  openingHoursText: string | null;
  isOpenNow: boolean | null;
  priceMinVnd: number | null;
  priceMaxVnd: number | null;
  priceUnit: string | null;
  summaryText: string;
  purposeTags: string[];
  amenities: {
    carParking: AmenityState;
    airConditioning: AmenityState;
    kidsPlayArea: AmenityState;
    petFriendly: AmenityState;
  };
  shopeefoodUrl: string | null;
  coverImageUrl: string;
  verifiedAt: string;
  reasonHint: string;
  videoCards: VideoCard[];
}

export interface Reviewer {
  slug: string;
  name: string;
  handle: string;
  area: string;
  collections: {
    slug: string;
    title: string;
    subtitle: string;
    placeIds: string[];
  }[];
}

export const MOCK_REVIEWERS: Reviewer[] = [
  {
    slug: 'may-di-choi',
    name: 'Mây Đi Chơi',
    handle: '@maydichoi',
    area: 'Quận 1, TP.HCM',
    collections: [
      { slug: 'ca-phe-tron-nang', title: 'Cà phê trốn nắng', subtitle: 'Bàn sáng, ngồi lâu thoải mái', placeIds: ['bbbbbbb1', 'bbbbbbb2', 'bbbbbbb5'] },
      { slug: 'an-trua-quan-1', title: 'Ăn trưa quanh Quận 1', subtitle: 'Đúng chi nhánh, lên món nhanh', placeIds: ['bbbbbbb3'] },
    ],
  },
  {
    slug: 'an-ghe-qua',
    name: 'An Ghé Qua',
    handle: '@anghequa',
    area: 'TP.HCM',
    collections: [
      { slug: 'an-khuya-sai-gon', title: 'Ăn khuya Sài Gòn', subtitle: 'Mở tới 2 giờ sáng', placeIds: ['bbbbbbb4'] },
    ],
  },
];

export const MOCK_PLACES: Place[] = [
  {
    id: 'bbbbbbb1', name: 'Hiên Nắng · Bờ Kênh', brandName: 'Hiên Nắng', branchLabel: 'Bờ Kênh',
    category: 'cafe', area: 'Quận 1', address: '123 Hoàng Sa, P. Đa Kao, Quận 1, TP.HCM',
    lat: 10.789, lng: 106.6975, mapsQuery: 'Hiên Nắng Bờ Kênh, 123 Hoàng Sa, Quận 1',
    directionsEnabled: true, openingHoursText: '07:30 – 22:00', isOpenNow: true,
    priceMinVnd: 45000, priceMaxVnd: 75000, priceUnit: 'đồ uống',
    summaryText: 'Không gian sáng, nhiều bàn sát cửa sổ nhìn ra kênh, nổi bật cà phê muối ít ngọt.',
    purposeTags: ['Học/Làm việc', 'Hẹn hò'],
    amenities: { carParking: 'unknown', airConditioning: 'yes', kidsPlayArea: 'no', petFriendly: 'no' },
    shopeefoodUrl: 'https://shopeefood.vn/ho-chi-minh/hien-nang-bo-kenh-demo',
    coverImageUrl: 'https://images.unsplash.com/photo-1509042239860-f550ce710b93?auto=format&fit=crop&w=400&q=75',
    verifiedAt: '20/12/2026', reasonHint: 'Gần Quận 1 · Có điều hòa đã xác minh',
    videoCards: [
      { id: 'v1', reviewerSlug: 'may-di-choi', reviewerName: 'Mây Đi Chơi', reviewerHandle: '@maydichoi', tiktokUrl: 'https://www.tiktok.com/@maydichoi/video/7400000000000000001', duration: '0:37', note: 'Bàn sát cửa sổ, cà phê muối ít ngọt', postedAt: '10/2026' },
      { id: 'v2', reviewerSlug: 'an-ghe-qua', reviewerName: 'An Ghé Qua', reviewerHandle: '@anghequa', tiktokUrl: 'https://www.tiktok.com/@anghequa/video/7400000000000000002', duration: '0:26', note: 'Lối vào giàn cây dễ nhận diện', postedAt: '11/2026' },
    ],
  },
  {
    id: 'bbbbbbb2', name: 'Hiên Nắng · Sân Gạch', brandName: 'Hiên Nắng', branchLabel: 'Sân Gạch',
    category: 'cafe', area: 'Bình Thạnh', address: '45 Điện Biên Phủ, P. 15, Bình Thạnh, TP.HCM',
    lat: 10.7992, lng: 106.7068, mapsQuery: 'Hiên Nắng Sân Gạch, 45 Điện Biên Phủ, Bình Thạnh',
    directionsEnabled: true, openingHoursText: '08:00 – 21:30', isOpenNow: true,
    priceMinVnd: 45000, priceMaxVnd: 79000, priceUnit: 'đồ uống',
    summaryText: 'Có khoảng sân gạch ngoài trời rộng, chụp ảnh đẹp buổi sáng.',
    purposeTags: ['Chụp ảnh', 'Tụ tập'],
    amenities: { carParking: 'yes', airConditioning: 'yes', kidsPlayArea: 'no', petFriendly: 'yes' },
    shopeefoodUrl: null,
    coverImageUrl: 'https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?auto=format&fit=crop&w=400&q=75',
    verifiedAt: '19/12/2026', reasonHint: 'Có bãi đỗ ô tô · Cho mang thú cưng',
    videoCards: [
      { id: 'v3', reviewerSlug: 'may-di-choi', reviewerName: 'Mây Đi Chơi', reviewerHandle: '@maydichoi', tiktokUrl: 'https://www.tiktok.com/@maydichoi/video/7400000000000000003', duration: '0:41', note: 'Khoảng sân gạch ngoài trời rộng', postedAt: '11/2026' },
    ],
  },
  {
    id: 'bbbbbbb3', name: 'Cơm Tre · Lê Lợi', brandName: 'Cơm Tre', branchLabel: 'Đường Lê Lợi',
    category: 'restaurant', area: 'Quận 1', address: '88 Lê Lợi, P. Bến Thành, Quận 1, TP.HCM',
    lat: 10.7735, lng: 106.7005, mapsQuery: 'Cơm Tre, 88 Lê Lợi, Quận 1',
    directionsEnabled: true, openingHoursText: '10:30 – 14:30 · 17:00 – 21:00', isOpenNow: true,
    priceMinVnd: 55000, priceMaxVnd: 95000, priceUnit: 'món',
    summaryText: 'Cơm phần văn phòng phục vụ nhanh, tách rõ khung giờ trưa và tối.',
    purposeTags: ['Gia đình', 'Tụ tập'],
    amenities: { carParking: 'no', airConditioning: 'yes', kidsPlayArea: 'no', petFriendly: 'no' },
    shopeefoodUrl: 'https://shopeefood.vn/ho-chi-minh/com-tre-le-loi-demo',
    coverImageUrl: 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&w=400&q=75',
    verifiedAt: '21/12/2026', reasonHint: 'Gần trung tâm Quận 1 · Có điều hòa',
    videoCards: [
      { id: 'v4', reviewerSlug: 'may-di-choi', reviewerName: 'Mây Đi Chơi', reviewerHandle: '@maydichoi', tiktokUrl: 'https://www.tiktok.com/@maydichoi/video/7400000000000000004', duration: '0:43', note: 'Cơm sườn nướng trưa văn phòng', postedAt: '10/2026' },
      { id: 'v5', reviewerSlug: 'may-di-choi', reviewerName: 'Mây Đi Chơi', reviewerHandle: '@maydichoi', tiktokUrl: 'https://www.tiktok.com/@maydichoi/video/7400000000000000005', duration: '0:31', note: 'Quay lại thử canh chua cá lóc', postedAt: '11/2026' },
    ],
  },
  {
    id: 'bbbbbbb4', name: 'Ốc Đêm · Bến Nghé', brandName: 'Ốc Đêm', branchLabel: 'Bến Nghé',
    category: 'restaurant', area: 'Quận 1', address: '19 Thái Văn Lung, P. Bến Nghé, Quận 1, TP.HCM',
    lat: 10.7798, lng: 106.7048, mapsQuery: 'Ốc Đêm Bến Nghé, 19 Thái Văn Lung, Quận 1',
    directionsEnabled: true, openingHoursText: '18:00 – 02:00 (qua đêm)', isOpenNow: false,
    priceMinVnd: 60000, priceMaxVnd: 180000, priceUnit: 'món',
    summaryText: 'Quán ốc mở khuya tới 2 giờ sáng, phù hợp đi nhóm đông.',
    purposeTags: ['Nhậu đêm', 'Tụ tập'],
    amenities: { carParking: 'unknown', airConditioning: 'no', kidsPlayArea: 'no', petFriendly: 'unknown' },
    shopeefoodUrl: null,
    coverImageUrl: 'https://images.unsplash.com/photo-1559847844-5315695dadae?auto=format&fit=crop&w=400&q=75',
    verifiedAt: '18/12/2026', reasonHint: 'Phù hợp ăn khuya & tụ tập',
    videoCards: [
      { id: 'v6', reviewerSlug: 'an-ghe-qua', reviewerName: 'An Ghé Qua', reviewerHandle: '@anghequa', tiktokUrl: 'https://www.tiktok.com/@anghequa/video/7400000000000000006', duration: '0:52', note: 'Ốc hương sốt trứng muối mở khuya', postedAt: '11/2026' },
    ],
  },
  {
    id: 'bbbbbbb5', name: 'Góc Nhỏ · Đa Kao', brandName: 'Góc Nhỏ', branchLabel: 'Hẻm Nguyễn Đình Chiểu',
    category: 'cafe', area: 'Quận 1', address: '12/4 Nguyễn Đình Chiểu, P. Đa Kao, Quận 1, TP.HCM',
    lat: 10.7865, lng: 106.6952, mapsQuery: 'Góc Nhỏ, 12/4 Nguyễn Đình Chiểu, Quận 1',
    directionsEnabled: true, openingHoursText: null, isOpenNow: null,
    priceMinVnd: null, priceMaxVnd: null, priceUnit: null,
    summaryText: 'Quán nhỏ trong hẻm yên tĩnh, đang chờ chủ quán xác nhận lại giờ và bảng giá.',
    purposeTags: ['Học/Làm việc'],
    amenities: { carParking: 'unknown', airConditioning: 'unknown', kidsPlayArea: 'unknown', petFriendly: 'unknown' },
    shopeefoodUrl: null,
    coverImageUrl: 'https://images.unsplash.com/photo-1511920170033-f8396924c348?auto=format&fit=crop&w=400&q=75',
    verifiedAt: '17/12/2026', reasonHint: 'Trong hẻm yên tĩnh Quận 1',
    videoCards: [
      { id: 'v7', reviewerSlug: 'may-di-choi', reviewerName: 'Mây Đi Chơi', reviewerHandle: '@maydichoi', tiktokUrl: 'https://www.tiktok.com/@maydichoi/video/7400000000000000007', duration: '0:29', note: 'Quán nhỏ đầu hẻm yên tĩnh', postedAt: '12/2026' },
    ],
  },
  {
    id: 'bbbbbbb6', name: 'Bún Bò Cũ · Trần Hưng Đạo', brandName: 'Bún Bò Cũ', branchLabel: 'Trần Hưng Đạo',
    category: 'restaurant', area: 'Quận 1', address: '210 Trần Hưng Đạo, P. Nguyễn Cư Trinh, Quận 1, TP.HCM',
    lat: 10.7642, lng: 106.6915, mapsQuery: 'Bún Bò Cũ, 210 Trần Hưng Đạo, Quận 1',
    directionsEnabled: false, openingHoursText: '06:30 – 13:30', isOpenNow: false,
    priceMinVnd: 50000, priceMaxVnd: 75000, priceUnit: 'món',
    summaryText: 'Đang xác minh lại thông tin chuyển mặt bằng từ báo sai của người dùng.',
    purposeTags: ['Gia đình'],
    amenities: { carParking: 'no', airConditioning: 'no', kidsPlayArea: 'no', petFriendly: 'no' },
    shopeefoodUrl: null,
    coverImageUrl: 'https://images.unsplash.com/photo-1582878826629-29b7ad1cdc43?auto=format&fit=crop&w=400&q=75',
    verifiedAt: '12/12/2026', reasonHint: 'Đang xác minh lại địa chỉ',
    videoCards: [
      { id: 'v8', reviewerSlug: 'an-ghe-qua', reviewerName: 'An Ghé Qua', reviewerHandle: '@anghequa', tiktokUrl: 'https://www.tiktok.com/@anghequa/video/7400000000000000008', duration: '0:34', note: 'Bún bò buổi sáng Trần Hưng Đạo', postedAt: '09/2026' },
    ],
  },
];

export function normalizeVietnamese(input: string): string {
  return input
    .toLowerCase()
    .replace(/đ/g, 'd')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

export function getReviewerCount(place: Place): number {
  return new Set(place.videoCards.map((c) => c.reviewerSlug)).size;
}
