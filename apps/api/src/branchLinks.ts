import {z} from 'zod';

function link(photos: boolean) {
  return z.string().trim().max(2048).refine(value => {
    if (!value) return true;
    if (!/^https:\/\/[^/\s]/i.test(value) || /[\s\\]/.test(value) || !URL.canParse(value)) return false;
    const url = new URL(value);
    if (url.username || url.password) return false;
    if (!photos) return true;
    if (url.port) return false;
    const {hostname, pathname} = url;
    if (hostname === 'maps.app.goo.gl') return /^\/[a-zA-Z0-9_-]+\/?$/.test(pathname);
    if (hostname === 'maps.google.com' || hostname === 'maps.google.com.vn')
      return pathname === '/' ? url.searchParams.has('q') : pathname.startsWith('/maps/');
    return /^(www\.)?google\.com(\.vn)?$/.test(hostname) && pathname.startsWith('/maps/');
  }).transform(value => value || null).nullish();
}

export const menuLink = link(false);
export const photoLink = link(true);
