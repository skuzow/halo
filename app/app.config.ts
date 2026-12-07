export default defineAppConfig({
  legal: {
    bindingLocale: 'es',
    documents: [
      { to: '/legal-notice', key: 'legalNotice' },
      { to: '/privacy', key: 'privacy' },
      { to: '/terms', key: 'terms' }
    ]
  }
});
