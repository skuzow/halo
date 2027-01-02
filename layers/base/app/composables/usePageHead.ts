import { SITE_NAME } from '../constants/site';

interface PageHead {
  title: () => string;
  description: () => string;
  siteNameFirst?: boolean;
  hasAddress?: boolean;
}

const normalizeAddress = (address: string) => new URL(address).href;

export const usePageHead = ({
  title,
  description,
  siteNameFirst = false,
  hasAddress = true
}: PageHead) => {
  const { locales } = useI18n();
  const localeHead = useLocaleHead({ dir: false, lang: false, seo: true });

  const fullTitle = () =>
    (siteNameFirst ? [SITE_NAME, title()] : [title(), SITE_NAME]).join(' - ');

  const isListedLanguage = (hreflang: string) =>
    hreflang === 'x-default' ||
    locales.value.some(({ code }) => code === hreflang);

  useHead({
    link: () =>
      hasAddress
        ? localeHead.value.link
            .filter(
              (link) => !('hreflang' in link) || isListedLanguage(link.hreflang)
            )
            .map((link) => ({ ...link, href: normalizeAddress(link.href) }))
        : [],
    meta: () =>
      localeHead.value.meta
        .filter(({ property }) => hasAddress || property !== 'og:url')
        .map((meta) =>
          meta.property === 'og:url'
            ? { ...meta, content: normalizeAddress(meta.content) }
            : meta
        )
  });

  useSeoMeta({
    title: fullTitle,
    ogTitle: fullTitle,
    twitterTitle: fullTitle,
    ogImageAlt: fullTitle,
    twitterImageAlt: fullTitle,
    description,
    ogDescription: description,
    twitterDescription: description
  });
};
