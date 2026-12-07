import type { Component } from 'vue';

export interface LegalSection {
  number: string;
  title: string;
  id: string;
}

export interface LegalDocumentVersion {
  default: Component;
  sections: LegalSection[];
}

export interface LegalDocumentLink {
  to: string;
  key: string;
}
