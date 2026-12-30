export type ResearchTabId = 'gap' | 'modes' | 'criteria';

export interface ResearchMetric {
  id: string; label: string; shortLabel: string; displayValue: string; value: number;
  tag: string; explanation: string; source: string; scope: string; caveat: string; url: string;
}

export interface ResearchTab {
  id: ResearchTabId; label: string; headline: string; summary: string;
  sameSamplePair?: [number, number]; metrics: ResearchMetric[];
}

export const RESEARCH_TABS: ResearchTab[] = [
  {
    id: 'gap', label: 'Vết gãy kênh', sameSamplePair: [1, 2],
    headline: 'Khám phá trên mạng xã hội, nhưng chốt quán lại quay về Google',
    summary: 'Mỗi cột là một khảo sát độc lập (chỉ cặp 47% → 10% thuộc cùng mẫu Tock). Kết hợp lại cho thấy rõ đứt gãy giữa bước xem và bước chốt.',
    metrics: [
      { id: 'soci-tiktok', label: 'Gen Z dùng TikTok khám phá địa điểm', shortLabel: 'Khám phá TikTok', displayValue: '62%', value: 62, tag: 'Mỹ · 2024', explanation: 'Nhóm 18–24 tuổi dùng TikTok vượt Google Search (61%) khi tìm cảm hứng địa điểm.', source: 'SOCi Consumer Behavior Index (2024)', scope: 'Mỹ · n = 1.002', caveat: 'Mẫu Gen Z Mỹ, phản ánh bước khám phá ban đầu.', url: 'https://golocal.soci.ai/rs/355-TUF-572/images/WEB%202024-02%20Consumer%20Behavior%20Index%202024.pdf?version=0' },
      { id: 'tock-discover', label: 'Khám phá quán ăn qua mạng xã hội', shortLabel: 'Khám phá MXH', displayValue: '47%', value: 47, tag: 'Mỹ · 2024', explanation: 'Gần một nửa thực khách biết đến quán mới từ nội dung mạng xã hội.', source: 'Tock Restaurant Discovery (2024)', scope: 'Mỹ · n = 270', caveat: 'Cùng mẫu với cột 10%; bối cảnh đặt bàn nhà hàng tại Mỹ.', url: 'https://join.exploretock.com/hubfs/Whitepapers/Tock-Restaurant%20Discovery-2024.pdf' },
      { id: 'tock-convert', label: 'Dùng MXH làm kênh chính để chốt quán', shortLabel: 'Chốt trên MXH', displayValue: '10%', value: 10, tag: 'Mỹ · 2024', explanation: 'Cùng nhóm thực khách trên, tỷ lệ chốt trực tiếp qua MXH giảm 37 điểm phần trăm.', source: 'Tock Restaurant Discovery (2024)', scope: 'Mỹ · n = 270', caveat: 'Chỉ dùng như chỉ báo đứt gãy hai bước, không suy thẳng % cho quán bình dân VN.', url: 'https://join.exploretock.com/hubfs/Whitepapers/Tock-Restaurant%20Discovery-2024.pdf' },
      { id: 'brightlocal-google', label: 'Kiểm đánh giá địa phương trên Google', shortLabel: 'Kiểm Google', displayValue: '83%', value: 83, tag: 'Mỹ · 2025', explanation: 'Đa số quay về Google kiểm đánh giá trước khi đi, trong khi TikTok chỉ đạt 20%.', source: 'BrightLocal Local Consumer Review Survey (2025)', scope: 'Mỹ · n = 1.026', caveat: 'Khảo sát gộp nhiều ngành dịch vụ địa phương tại Mỹ.', url: 'https://www.brightlocal.com/research/local-consumer-review-survey/' },
    ],
  },
  {
    id: 'modes', label: 'Giải trí vs. Thực dụng',
    headline: 'Tối ưu chỉ cần khi rời chế độ lướt giải trí sang ý định đi ăn ngay',
    summary: 'Học thuyết Hedonic và Utilitarian (Babin et al., 1994) tách bạch hai trạng thái: lúc rảnh họ lướt để vui, lúc cần đi ăn họ lọc theo vị trí.',
    metrics: [
      { id: 'decisionlab-reach', label: 'Độ phủ TikTok trong nhóm Gen Z Việt Nam', shortLabel: 'Phủ Gen Z VN', displayValue: '77%', value: 77, tag: 'VN · 2025', explanation: 'TikTok là kênh thói quen sẵn có của người trẻ VN nên không thể thay thế hành vi lướt của họ.', source: 'Decision Lab — Connected Consumer VN (2025)', scope: 'Việt Nam · Gen Z', caveat: 'Đo độ phủ nền tảng chung tại Việt Nam.', url: 'https://www.decisionlab.co/connected-consumer' },
      { id: 'decisionlab-fun', label: 'Gen Z VN chọn TikTok giải trí video', shortLabel: 'Giải trí VN', displayValue: '42%', value: 42, tag: 'VN · 2025', explanation: 'Lúc rảnh họ lướt không mục đích (31%–43%) để giải trí, hoàn toàn không cần tìm nhanh.', source: 'Decision Lab — Connected Consumer VN (2025)', scope: 'Việt Nam · Gen Z', caveat: 'Chưa tách riêng nội dung ẩm thực; RMap chủ động bỏ qua khoảnh khắc này.', url: 'https://www.decisionlab.co/connected-consumer' },
      { id: 'mgh-farther', label: 'Sẵn sàng đi xa hơn vì quán trên TikTok', shortLabel: 'Đi xa hơn', displayValue: '56%', value: 56, tag: 'Mỹ · 2024', explanation: 'Khi bị cuốn theo cảm hứng (53% vì món hấp dẫn), người dùng không ưu tiên quán gần nhất.', source: 'MGH TikTok Restaurant Survey (11/2024)', scope: 'Mỹ · n = 1.142', caveat: 'Khảo sát tự báo cáo tại Mỹ; 58% từng ghé quán sau khi xem TikTok.', url: 'https://mghus.com/insights/survey-tiktok-drives-restaurant-sales-2/' },
      { id: 'google-24h', label: 'Tìm địa điểm gần trên di động ghé trong 24h', shortLabel: 'Ghé trong 24h', displayValue: '76%', value: 76, tag: 'Mỹ · Google', explanation: 'Khi đã phát sinh nhu cầu cụ thể, tìm kiếm quanh vị trí chuyển thẳng thành hành động đi ngay.', source: 'Google / Ipsos — Think with Google', scope: 'Mỹ · Tìm kiếm di động', caveat: 'Gộp nhiều ngành bán lẻ/dịch vụ tại Mỹ; 28% dẫn tới giao dịch ngay.', url: 'https://www.thinkwithgoogle.com/_qs/documents/620/mobile-search-trends-consumers-to-stores.pdf' },
    ],
  },
  {
    id: 'criteria', label: 'Đúng tiêu chí > Nhanh',
    headline: 'Chọn đúng tiêu chí (hợp nhóm, đúng ví, đáng tin) đứng trước tốc độ',
    summary: 'Người dùng sẵn sàng tốn thêm chút thời gian để chọn đúng quán thay vì chọn nhanh nhưng sai kỳ vọng.',
    metrics: [
      { id: 'mobilehci-group', label: 'Thích chọn quán hợp nhóm dù lâu hơn', shortLabel: 'Hợp nhóm', displayValue: '88,1%', value: 88.1, tag: 'Mỹ · HCI', explanation: 'Dù mất 7,42 phút so với 5,81 phút, đa số vẫn chọn công cụ giúp nhóm đồng thuận tốt hơn.', source: 'Amini et al. — ACM MobileHCI (2013)', scope: 'Mỹ · n = 21 cặp', caveat: 'Cỡ mẫu thực nghiệm nhỏ; bác bỏ giả định nhanh hơn luôn được chọn.', url: 'https://www.cs.cmu.edu/~ehayashi/papers/investigating_collaborative_mobile_search_behaviors.pdf' },
      { id: 'ipos-budget', label: 'Coi 101–200k/người hợp lý khi ăn nhóm VN', shortLabel: 'Ví 101–200k VN', displayValue: '55,9%', value: 55.89, tag: 'VN · 2026', explanation: 'Mức chi tiêu rõ ràng là bộ lọc thực tế nhất của thực khách Việt khi hẹn bạn bè hoặc gia đình.', source: 'iPOS.vn & Nestlé Professional (H1/2026)', scope: 'Việt Nam · n = 934', caveat: 'Đo mức cảm nhận hợp lý tại 15 tỉnh thành, thay đổi theo quận.', url: 'https://fnbhcm.com/client-assets/files/bao-cao-thi-truong-fb-6-thang-dau-2026-ipos-nestle.pdf' },
      { id: 'ipos-dinner', label: 'Bữa tối dưới 50k tại VN (giảm từ 47,6%)', shortLabel: 'Bữa <50k VN', displayValue: '36,9%', value: 36.93, tag: 'VN · 2026', explanation: 'Người ăn tối chi mạnh tay hơn trước nên rủi ro chọn nhầm quán tốn kém hơn và cần kiểm kỹ.', source: 'iPOS.vn & Nestlé Professional (H1/2026)', scope: 'Việt Nam · n = 934', caveat: 'Phản ánh xu hướng nâng mức chi bữa tối trên mẫu khảo sát H1/2026.', url: 'https://fnbhcm.com/client-assets/files/bao-cao-thi-truong-fb-6-thang-dau-2026-ipos-nestle.pdf' },
      { id: 'brightlocal-tt', label: 'Dùng TikTok để kiểm đánh giá địa phương', shortLabel: 'Kiểm trên TikTok', displayValue: '20%', value: 20, tag: 'Mỹ · 2025', explanation: 'Chỉ 1/5 người dùng TikTok để xác thực độ tin cậy quán (so với 83% trên Google).', source: 'BrightLocal Local Consumer Review Survey (2025)', scope: 'Mỹ · n = 1.026', caveat: 'Mẫu tại Mỹ; củng cố việc cần lớp kiểm chứng tách khỏi review cảm tính.', url: 'https://www.brightlocal.com/research/local-consumer-review-survey/' },
    ],
  },
];

export const HIGHLIGHT_FACTS = [
  { value: '~40%', title: 'Gen Z tìm chỗ ăn trưa trên TikTok/IG', note: 'Tỷ lệ người trẻ bỏ qua Google Maps ở bước khởi đầu khi tìm quán ăn trưa.', source: 'Google Internal Study (2022)', url: 'https://techcrunch.com/2022/07/12/google-exec-suggests-instagram-and-tiktok-are-eating-into-googles-core-products-search-and-maps/' },
  { value: '0,229', title: 'Chất lượng thông tin tại TP.HCM', note: 'Hệ số tác động lớn nhất tới thái độ chọn quán, theo sau là độ tin cậy (0,209).', source: 'Trần Văn Đạt, JED (2025 · n = 409)', url: 'https://js.ktpt.edu.vn/index.php/jed/article/download/2056/786/19654' },
  { value: 'Giá #1', title: 'Tiêu chí đổi theo hoàn cảnh đi ăn', note: 'Gặp bạn bè ưu tiên giá số 1; dịp ăn mừng ưu tiên lời giới thiệu số 1.', source: 'MDPI IJERPH (2020 · n = 539)', url: 'https://www.mdpi.com/1660-4601/17/17/6276' },
];

export const CHANNEL_GAP = [
  { title: 'TikTok · Mạnh cảm hứng, yếu chốt quán', body: 'Hình dung món và không gian tốt, nhưng khó lọc quanh khu vực hẹn, thiếu giá tại quán và người ăn dè chừng review booking.' },
  { title: 'Google Maps · Mạnh xác thực, yếu trực quan', body: 'Mạnh vị trí, giờ mở và đánh giá khách thật (83%), nhưng ảnh tĩnh khó coi độ sạch món thật; nhiều quán đóng cửa cập nhật chậm.' },
  { title: 'Khe hở RMap · Giả thuyết cần kiểm chứng', body: 'Chỉ nhắm người chọn quán đi nhóm đã có mốc hẹn (bỏ lướt giải trí & quán quen). Chưa có số liệu chứng minh user VN sẽ mở thêm web thứ 3 — cần test ngoài vòng quen và đo quay lại sau 14 ngày.' },
];
