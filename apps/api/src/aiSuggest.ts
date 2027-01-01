import {Router,type RequestHandler} from 'express';
import {z} from 'zod';
import {guard} from './auth.js';
import {check} from './common.js';

export const PURPOSE_TAGS = ['hoc-lam-viec', 'hen-ho', 'tu-tap', 'chup-anh', 'gia-dinh', 'nhau-dem'] as const;
type PurposeTag = (typeof PURPOSE_TAGS)[number];
type Tri = 'yes' | 'no' | 'unknown';

export interface AiSuggestion {
  status: 'draft';
  model: string;
  summary_text: string;
  purpose_tags: PurposeTag[];
  amenities_json: {car_parking: Tri; air_conditioning: Tri; kids_play_area: Tri; pet_friendly: Tri};
  reasons: string[];
}

export const aiInputSchema = z.object({
  brand_name: z.string().trim().min(1).max(120),
  branch_label: z.string().trim().max(120).optional().default(''),
  category: z.enum(['restaurant', 'cafe', 'fast_food']),
  address: z.string().trim().min(5).max(350),
  notes: z.array(z.string().trim().max(300)).max(15).optional().default([]),
  price_min_vnd: z.number().int().min(0).max(1_000_000_000).nullish(),
  price_max_vnd: z.number().int().min(0).max(1_000_000_000).nullish(),
  opening_hours_hint: z.string().trim().max(200).nullish(),
});
export type AiSuggestInput = z.infer<typeof aiInputSchema>;

const TAG_SET = new Set<string>(PURPOSE_TAGS);
const TRI_SET = new Set<string>(['yes', 'no', 'unknown']);
const tri = (v: unknown): Tri => (typeof v === 'string' && TRI_SET.has(v) ? (v as Tri) : 'unknown');

const OLLAMA_SCHEMA = {
  type: 'object',
  required: ['summary_text', 'purpose_tags', 'amenities_json', 'reasons'],
  properties: {
    summary_text: {type: 'string'},
    purpose_tags: {type: 'array', items: {type: 'string', enum: [...PURPOSE_TAGS]}},
    amenities_json: {
      type: 'object',
      required: ['car_parking', 'air_conditioning', 'kids_play_area', 'pet_friendly'],
      properties: {
        car_parking: {type: 'string', enum: ['yes', 'no', 'unknown']},
        air_conditioning: {type: 'string', enum: ['yes', 'no', 'unknown']},
        kids_play_area: {type: 'string', enum: ['yes', 'no', 'unknown']},
        pet_friendly: {type: 'string', enum: ['yes', 'no', 'unknown']},
      },
    },
    reasons: {type: 'array', items: {type: 'string'}},
  },
};

const SYSTEM_PROMPT = [
  'Bạn là trợ lý biên tập dữ liệu quán ăn RMap tại TP.HCM. Chỉ dựa vào JSON đầu vào, tuyệt đối không bịa thông tin.',
  'Viết summary_text 1-2 câu tiếng Việt tự nhiên (tối đa 220 ký tự), không emoji.',
  'Chỉ chọn purpose_tags trong: hoc-lam-viec, hen-ho, tu-tap, chup-anh, gia-dinh, nhau-dem (tối đa 4 nhãn).',
  'Mỗi tiện ích trong amenities_json chỉ ghi yes/no khi đầu vào nêu rõ; nếu không nêu rõ BẮT BUỘC ghi unknown.',
  'Mục reasons ghi 1-3 lý do ngắn bằng tiếng Việt nêu rõ bằng chứng lấy từ đầu vào.',
].join(' ');

export function sanitizeSuggestion(raw: unknown, model: string): AiSuggestion {
  const obj = raw && typeof raw === 'object' ? (raw as Record<string, any>) : null;
  const summary = typeof obj?.summary_text === 'string' ? obj.summary_text.trim().slice(0, 260) : '';
  check(summary.length >= 10, 'AI trả dữ liệu chưa hợp lệ, vui lòng thử lại', 502);
  const rawTags = Array.isArray(obj?.purpose_tags) ? obj.purpose_tags : [];
  const purpose_tags = [...new Set(rawTags.filter((t): t is PurposeTag => typeof t === 'string' && TAG_SET.has(t)))].slice(0, 4);
  const am = obj?.amenities_json && typeof obj.amenities_json === 'object' ? obj.amenities_json : {};
  const reasons = (Array.isArray(obj?.reasons) ? obj.reasons : [])
    .filter((r): r is string => typeof r === 'string' && r.trim().length > 0)
    .map(r => r.trim().slice(0, 160))
    .slice(0, 5);
  return {
    status: 'draft',
    model,
    summary_text: summary,
    purpose_tags,
    amenities_json: {
      car_parking: tri(am.car_parking),
      air_conditioning: tri(am.air_conditioning),
      kids_play_area: tri(am.kids_play_area),
      pet_friendly: tri(am.pet_friendly),
    },
    reasons,
  };
}

// Keep only claims supported by explicit statements in the supplied notes.
// Unknown wording or conflicting mentions require a human decision.
const amenityTerms = {
  car_parking: 'bãi (?:đỗ |giữ )?(?:xe )?(?:ô tô|xe hơi)|chỗ (?:đỗ|đậu) (?:xe )?ô tô',
  air_conditioning: 'máy lạnh|điều hoà|điều hòa',
  kids_play_area: 'khu (?:vui )?chơi (?:cho )?(?:trẻ em|trẻ nhỏ)',
  pet_friendly: 'cho phép (?:mang |đưa )?thú cưng(?: vào)?|thân thiện với thú cưng',
};
const purposeTerms: Record<PurposeTag,string> = {
  'hoc-lam-viec':'học(?: bài| tập)?|làm việc',
  'hen-ho':'hẹn hò', 'tu-tap':'tụ tập', 'chup-anh':'chụp ảnh',
  'gia-dinh':'gia đình', 'nhau-dem':'nhậu đêm',
};

function groundDraft(draft: AiSuggestion, notes: string[]): AiSuggestion {
  const clauses = notes.flatMap(note => note.split(/[.,;!\n]/u)).map(s => s.trim()).filter(Boolean);
  const excerpts = new Set<string>();
  function supported(terms: string, prefix: string, claim: Tri) {
    if (claim === 'unknown') return false;
    const mention = new RegExp('(?:^| )(' + terms + ')(?:$|[^\\p{L}])', 'iu');
    const exact = new RegExp('^(?:quán (?:rộng )?)?' + prefix + '(?:' + terms + ')$', 'iu');
    const normalized = (c: string) => c.normalize('NFC').replace(/\s+/gu, ' ');
    const matches = clauses.filter(c => mention.test(normalized(c)));
    if (!matches.length || !matches.every(c => exact.test(normalized(c)))) return false;
    excerpts.add(matches[0]);
    return true;
  }
  draft.purpose_tags = draft.purpose_tags.filter(tag =>
    supported(purposeTerms[tag], '(?:phù hợp|thích hợp|hợp|lý tưởng) (?:cho |để |đi )?', 'yes'));
  for (const key of Object.keys(amenityTerms) as (keyof typeof amenityTerms)[]) {
    const value = draft.amenities_json[key];
    const prefix = key === 'pet_friendly' ? '' : 'có ';
    if (!supported(amenityTerms[key], (value === 'no' ? 'không ' : '') + prefix, value)) {
      draft.amenities_json[key] = 'unknown';
    }
  }
  draft.reasons = [...excerpts];
  return draft;
}

export async function suggestPlaceDraft(
  rawInput: AiSuggestInput,
  opts?: {baseUrl?: string; model?: string; timeoutMs?: number},
): Promise<AiSuggestion> {
  const input = aiInputSchema.parse(rawInput);
  const baseUrl = (opts?.baseUrl || process.env.OLLAMA_BASE_URL || 'http://127.0.0.1:11434').replace(/\/$/, '');
  const model = opts?.model || process.env.OLLAMA_MODEL || 'qwen2.5:7b';
  let response: Response;
  try {
    response = await fetch(baseUrl + '/api/chat', {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      signal: AbortSignal.timeout(opts?.timeoutMs ?? 35_000),
      body: JSON.stringify({
        model,
        stream: false,
        format: OLLAMA_SCHEMA,
        options: {temperature: 0.1, num_predict: 280},
        messages: [
          {role: 'system', content: SYSTEM_PROMPT},
          {role: 'user', content: JSON.stringify(input)},
        ],
      }),
    });
  } catch {
    throw Object.assign(new Error('Chưa bật Ollama cục bộ hoặc hết thời gian chờ'), {status: 503, public: true});
  }
  check(response.ok, 'Chưa bật Ollama cục bộ hoặc chưa tải model', 503);
  const payload = (await response.json().catch(() => null)) as {message?: {content?: string}} | null;
  let parsed: unknown = null;
  try { parsed = payload?.message?.content ? JSON.parse(payload.message.content) : null; } catch { parsed = null; }
  check(parsed, 'AI trả dữ liệu chưa hợp lệ, vui lòng thử lại', 502);
  return groundDraft(sanitizeSuggestion(parsed, model), input.notes);
}

let activeAiJobs = 0;
export function createAiSuggestRouter(authGuard: RequestHandler = guard, opts?: {baseUrl?: string; model?: string}) {
  const router = Router();
  router.post('/manage/ai-suggest', authGuard, async (req, res) => {
    const input = aiInputSchema.parse(req.body);
    check(activeAiJobs < 2, 'AI đang xử lý yêu cầu khác, thử lại sau vài giây', 429);
    activeAiJobs++;
    try { res.json(await suggestPlaceDraft(input, opts)); } finally { activeAiJobs--; }
  });
  return router;
}

export const aiSuggest = createAiSuggestRouter();
