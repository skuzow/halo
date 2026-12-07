import type { LegalDocumentLink } from './types/legal';

export default defineAppConfig({
  legal: {
    bindingLocale: '',
    documents: [] as LegalDocumentLink[]
  }
});
