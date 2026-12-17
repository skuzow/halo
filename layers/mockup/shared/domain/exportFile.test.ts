import { describe, expect, it } from 'vitest';
import {
  EXPORT_FORMAT_NAMES,
  exportBackground,
  exportFileName,
  exportSize
} from './exportFile';

describe('exportFileName', () => {
  it.each([
    ['Lumen Example.png', 'halo-lumen-example-2400x1260.png'],
    ['  --Pricing__Page (v2)!!.webp', 'halo-pricing-page-v2-2400x1260.png'],
    ['archive.tar.gz', 'halo-archive-tar-2400x1260.png'],
    ['café.menu.jpg', 'halo-caf-menu-2400x1260.png'],
    ['★★★.png', 'halo-mockup-2400x1260.png'],
    ['', 'halo-mockup-2400x1260.png']
  ])('names an Export of the upload %j as %s', (name, fileName) => {
    expect(
      exportFileName(
        { kind: 'upload', name },
        { width: 2400, height: 1260 },
        'png'
      )
    ).toBe(fileName);
  });

  it.each([
    ['vuejs.org', 'halo-vuejs-org-2400x1260.png'],
    ['vuejs.org.', 'halo-vuejs-org-2400x1260.png'],
    ['vuejs.org/guide', 'halo-vuejs-org-2400x1260.png'],
    ['vuejs.org:8080', 'halo-vuejs-org-8080-2400x1260.png'],
    ['vuejs.org/?token=s3cret', 'halo-vuejs-org-2400x1260.png'],
    ['españa.es', 'halo-espana-es-2400x1260.png'],
    ['españa.es:8080/guía', 'halo-espana-es-8080-2400x1260.png'],
    ['vuejs.org/a.html#Top', 'halo-vuejs-org-2400x1260.png'],
    ['vuejs.org/日本語', 'halo-vuejs-org-2400x1260.png'],
    ['日本語.jp', 'halo-mockup-2400x1260.png'],
    ['пример.com:8080/guide', 'halo-mockup-2400x1260.png']
  ])('names an Export of a Capture of %s as %s', (name, fileName) => {
    expect(
      exportFileName(
        { kind: 'capture', name },
        { width: 2400, height: 1260 },
        'png'
      )
    ).toBe(fileName);
  });

  it.each([
    ['png', 'halo-landing-1200x630.png'],
    ['jpeg', 'halo-landing-1200x630.jpg'],
    ['webp', 'halo-landing-1200x630.webp']
  ] as const)('ends a %s Export in %s', (format, fileName) => {
    expect(
      exportFileName(
        { kind: 'upload', name: 'landing.png' },
        { width: 1200, height: 630 },
        format
      )
    ).toBe(fileName);
  });
});

describe('exportSize', () => {
  it.each([
    ['og', 1, { width: 1200, height: 630 }],
    ['og', 2, { width: 2400, height: 1260 }],
    ['og', 3, { width: 3600, height: 1890 }],
    ['16:9', 3, { width: 5760, height: 3240 }]
  ] as const)('sizes the %s Canvas at %i× to %o', (canvas, scale, size) => {
    expect(exportSize(canvas, scale)).toEqual(size);
  });
});

describe('exportBackground', () => {
  it('fills a JPEG white when the Backdrop Style is None', () => {
    expect(exportBackground('jpeg', 'none')).toBe('#ffffff');
  });

  it.each([
    ['png', 'none'],
    ['webp', 'none'],
    ['jpeg', 'glow'],
    ['png', 'solid']
  ] as const)('leaves a %s with the %s Backdrop unfilled', (format, style) => {
    expect(exportBackground(format, style)).toBeUndefined();
  });
});

describe('EXPORT_FORMAT_NAMES', () => {
  it('lists PNG, JPEG and WebP in that order', () => {
    expect(EXPORT_FORMAT_NAMES).toEqual(['png', 'jpeg', 'webp']);
  });
});
