export const canonicalLinks = () =>
  [...document.head.querySelectorAll('link[rel="canonical"]')].map((link) =>
    link.getAttribute('href')
  );

export const languageLinks = () =>
  [...document.head.querySelectorAll('link[rel="alternate"][hreflang]')].map(
    (link) => [link.getAttribute('hreflang'), link.getAttribute('href')]
  );

export const ogContents = (property: string) =>
  [...document.head.querySelectorAll(`meta[property="${property}"]`)].map(
    (meta) => meta.getAttribute('content')
  );

export const namedContents = (name: string) =>
  [...document.head.querySelectorAll(`meta[name="${name}"]`)].map((meta) =>
    meta.getAttribute('content')
  );

export const iconLinks = () =>
  [
    ...document.head.querySelectorAll(
      'link[rel="icon"], link[rel="shortcut icon"], link[rel="apple-touch-icon"], link[rel="mask-icon"]'
    )
  ].map((link) => ({
    rel: link.getAttribute('rel'),
    href: link.getAttribute('href'),
    type: link.getAttribute('type'),
    sizes: link.getAttribute('sizes')
  }));
