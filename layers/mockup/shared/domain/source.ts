export type Source =
  { kind: 'address'; url: string } | { kind: 'upload'; file: File };
