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
