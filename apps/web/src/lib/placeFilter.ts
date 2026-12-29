import type { Place } from '../data/mockData';

export type BudgetFilter = 'all' | 'under60' | 'under100';

export interface ConditionFilters {
  priceFilter: BudgetFilter;
  onlyOpen: boolean;
  onlyAc: boolean;
}

export interface UnverifiedPlaceItem {
  place: Place;
  missing: string[];
}

export interface PartitionedPlaces {
  matched: Place[];
  unverified: UnverifiedPlaceItem[];
}

export function partitionPlacesByCondition(
  places: Place[],
  filters: ConditionFilters,
): PartitionedPlaces {
  const limit = filters.priceFilter === 'under60' ? 60000 : filters.priceFilter === 'under100' ? 100000 : null;
  const matched: Place[] = [];
  const unverified: UnverifiedPlaceItem[] = [];

  for (const p of places) {
    const missing: string[] = [];
    let rejected = false;

    if (filters.onlyOpen) {
      if (p.isOpenNow === false) rejected = true;
      else if (p.isOpenNow !== true) missing.push('chưa rõ giờ');
    }

    if (!rejected && filters.onlyAc) {
      if (p.amenities.airConditioning === 'no') rejected = true;
      else if (p.amenities.airConditioning !== 'yes') missing.push('chưa rõ điều hòa');
    }

    if (!rejected && limit !== null) {
      if (p.priceMinVnd == null || !Number.isFinite(p.priceMinVnd) || p.priceMinVnd <= 0) {
        missing.push('chưa rõ giá');
      } else if (p.priceMinVnd > limit) {
        rejected = true;
      }
    }

    if (rejected) continue;
    if (missing.length === 0) matched.push(p);
    else unverified.push({ place: p, missing });
  }

  return { matched, unverified };
}

export function describeUnverifiedReason(items: UnverifiedPlaceItem[]): string {
  const counts = new Map<string, number>();
  for (const item of items) {
    for (const label of item.missing) {
      counts.set(label, (counts.get(label) ?? 0) + 1);
    }
  }
  const ordered = ['chưa rõ giá', 'chưa rõ giờ', 'chưa rõ điều hòa'].filter((k) => counts.has(k));
  if (ordered.length === 0) return 'chưa đủ thông tin';
  if (ordered.length === 1) return ordered[0];
  return `${ordered.slice(0, -1).join(', ')} hoặc ${ordered[ordered.length - 1]}`;
}
