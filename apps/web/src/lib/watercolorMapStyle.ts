import type { StyleSpecification } from 'maplibre-gl';

const OPENFREEMAP_LIBERTY_URL = 'https://tiles.openfreemap.org/styles/liberty';

const HIDDEN_KEYWORDS = [
  'poi',
  'housenumber',
  'transit',
  'aeroway',
  'rail',
  'oneway',
  'shield',
  'ferry',
  'building-3d',
  'building_3d',
  'peak',
  'country_other',
  'neighbourhood',
  'quarter',
  'hamlet',
  'label_other',
  'place_other',
  'village',
];

const PARK_KEYWORDS = ['park', 'grass', 'wood', 'forest', 'garden', 'green', 'meadow', 'cemetery', 'recreation'];

export async function buildWatercolorMapStyle(): Promise<StyleSpecification> {
  const response = await fetch(OPENFREEMAP_LIBERTY_URL);
  if (!response.ok) {
    throw new Error(`Failed to fetch OpenFreeMap style: ${response.status}`);
  }
  const style = (await response.json()) as StyleSpecification;

  style.layers = style.layers
    .filter((layer) => {
      const id = layer.id.toLowerCase();
      return !HIDDEN_KEYWORDS.some((kw) => id.includes(kw));
    })
    .map((layer) => {
      const id = layer.id.toLowerCase();
      const next = { ...layer, paint: { ...(layer.paint as Record<string, unknown> | undefined) }, layout: { ...(layer.layout as Record<string, unknown> | undefined) } };

      if (next.type === 'background') {
        next.paint['background-color'] = '#FFE5CA';
      }

      if (next.type === 'fill') {
        if (id.includes('water')) {
          next.paint['fill-color'] = '#83CDE9';
          next.paint['fill-outline-color'] = '#6CBCE0';
        } else if (PARK_KEYWORDS.some((kw) => id.includes(kw))) {
          next.paint['fill-color'] = '#BFD994';
          next.paint['fill-opacity'] = 0.88;
        } else if (id.includes('building')) {
          next.paint['fill-color'] = '#F5D6B8';
          next.paint['fill-opacity'] = 0.55;
          delete next.paint['fill-outline-color'];
        } else if (id.includes('landuse') || id.includes('landcover') || id.includes('residential') || id.includes('urban')) {
          next.paint['fill-color'] = '#FFE5CA';
          next.paint['fill-opacity'] = 0.65;
        }
      }

      if (next.type === 'line') {
        if (id.includes('waterway') || id.includes('river')) {
          next.paint['line-color'] = '#83CDE9';
        } else if (id.includes('boundary') || id.includes('admin')) {
          next.paint['line-color'] = '#DFC4A8';
          next.paint['line-opacity'] = 0.45;
        } else if (id.includes('casing')) {
          next.paint['line-color'] = '#F2D2B4';
          next.paint['line-opacity'] = 0.7;
        } else if (id.includes('road') || id.includes('highway') || id.includes('street') || id.includes('bridge') || id.includes('tunnel') || id.includes('path')) {
          next.paint['line-color'] = '#FFFCF5';
        }
      }

      if (next.type === 'symbol') {
        if (id.includes('water')) {
          next.paint['text-color'] = '#3C81A4';
          next.paint['text-halo-color'] = '#E5F5FC';
          next.paint['text-halo-width'] = 1.8;
        } else if (id.includes('place') || id.includes('city') || id.includes('town') || id.includes('suburb') || id.includes('neighbourhood')) {
          next.paint['text-color'] = '#472313';
          next.paint['text-halo-color'] = '#FFF9F1';
          next.paint['text-halo-width'] = 2.4;
          if (id.includes('neighbourhood') || id.includes('quarter')) {
            next.minzoom = 14.5;
          }
        } else if (id.includes('road') || id.includes('highway') || id.includes('street')) {
          next.paint['text-color'] = '#846858';
          next.paint['text-halo-color'] = '#FFFCF5';
          next.paint['text-halo-width'] = 2;
          next.minzoom = Math.max(next.minzoom ?? 13.5, 13.5);
        }
      }

      return next as typeof layer;
    });

  return style;
}
