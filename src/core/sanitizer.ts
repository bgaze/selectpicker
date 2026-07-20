/**
 * HTML sanitizer for custom option content (`data-content`). jQuery-free port:
 * drops non-whitelisted elements and attributes, and validates URI attributes
 * against safe URL / data-URL patterns. A custom `sanitizeFn` bypasses all of it.
 */
import type { SanitizeFn, WhiteList } from './types';

/** URLs with a safe scheme, or scheme-less/relative URLs. Blocks `javascript:` etc. */
const SAFE_URL_PATTERN = /^(?:(?:https?|mailto|tel|ftp|sms|file):|[^&:/?#]*(?:[/?#]|$))/i;

/** Base64 `data:` URLs restricted to a fixed set of image/video/audio MIME types. */
const DATA_URL_PATTERN =
  /^data:(?:image\/(?:bmp|gif|jpeg|jpg|png|tiff|webp)|video\/(?:mpeg|mp4|ogg|webm)|audio\/(?:mp3|oga|ogg|opus));base64,[a-z0-9+/]+=*$/i;

/** Attributes whose value is a URL and must pass URL validation. */
const URI_ATTRIBUTES = new Set([
  'background',
  'cite',
  'href',
  'itemtype',
  'longdesc',
  'poster',
  'src',
  'xlink:href',
]);

/** Whether `attr` is allowed given the merged allow-list for its element. */
export function allowedAttribute(attr: Attr, allowedList: Array<string | RegExp>): boolean {
  const name = attr.name.toLowerCase();

  if (allowedList.includes(name)) {
    if (URI_ATTRIBUTES.has(name)) {
      return SAFE_URL_PATTERN.test(attr.value) || DATA_URL_PATTERN.test(attr.value);
    }
    return true;
  }

  return allowedList.some((entry) => entry instanceof RegExp && entry.test(name));
}

/**
 * Sanitize an HTML string against `whiteList` and return the cleaned HTML.
 * Parsing happens inside an inert `<template>` (no scripts run, no resources load).
 */
export function sanitize(
  html: string,
  whiteList: WhiteList,
  sanitizeFn: SanitizeFn | null = null,
): string {
  if (!html) return html;

  const template = document.createElement('template');
  template.innerHTML = html;

  if (sanitizeFn) {
    sanitizeFn(Array.from(template.content.children));
    return template.innerHTML;
  }

  for (const el of Array.from(template.content.querySelectorAll('*'))) {
    const tag = el.tagName.toLowerCase();

    if (!Object.prototype.hasOwnProperty.call(whiteList, tag)) {
      el.remove();
      continue;
    }

    const allowed = [...(whiteList['*'] ?? []), ...(whiteList[tag] ?? [])];
    for (const attribute of Array.from(el.attributes)) {
      if (!allowedAttribute(attribute, allowed)) {
        el.removeAttribute(attribute.name);
      }
    }
  }

  return template.innerHTML;
}
