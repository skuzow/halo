import { readdirSync, realpathSync } from 'node:fs';
import { mkdir, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { build, createNitro, prepare } from 'nitropack/core';
import type { NitroConfig } from 'nitropack/types';
import type { TestProject } from 'vitest/node';
import { experimental_readRawConfig as readRawConfig } from 'wrangler';

declare module 'vitest' {
  export interface ProvidedContext {
    serverConfigPath: string;
    compatibilityDate: string;
  }
}

const resolvePath = (path: string) =>
  fileURLToPath(new URL(path, import.meta.url));

const ROOT_DIR = resolvePath('../..');

const OUTPUT_DIR = resolvePath('../../node_modules/.cache/halo-server-tests');

const LAYERS = readdirSync(resolvePath('../../layers'));

const nitroRequire = createRequire(
  realpathSync(resolvePath('../../node_modules/nitropack/package.json'))
);

const nitroOwnH3 = () =>
  nitroRequire.resolve('h3').replace(/index\.cjs$/, 'index.mjs');

const layerDir = (layer: string) => resolvePath(`../../layers/${layer}`);

const { rawConfig } = readRawConfig({
  config: resolvePath('../../wrangler.jsonc')
});

const COMPATIBILITY_DATE = rawConfig.compatibility_date as string &
  NitroConfig['compatibilityDate'];

const writeServerConfig = async () => {
  const configPath = `${OUTPUT_DIR}/wrangler.json`;

  await mkdir(OUTPUT_DIR, { recursive: true });
  await writeFile(
    configPath,
    JSON.stringify({ ...rawConfig, main: 'server/index.mjs' })
  );

  return configPath;
};

export default async (project: TestProject) => {
  const buildServer = async () => {
    const nitro = await createNitro({
      rootDir: ROOT_DIR,
      srcDir: 'server',
      buildDir: `${OUTPUT_DIR}/build`,
      output: { dir: OUTPUT_DIR },
      preset: 'cloudflare_module',
      compatibilityDate: COMPATIBILITY_DATE,
      cloudflare: { deployConfig: false, nodeCompat: true },
      scanDirs: LAYERS.map((layer) => `${layerDir(layer)}/server`),
      alias: {
        h3: nitroOwnH3(),
        ...Object.fromEntries(
          LAYERS.map((layer) => [`#layers/${layer}`, layerDir(layer)])
        )
      },
      typescript: { generateTsConfig: false },
      logLevel: 1
    });

    await prepare(nitro);
    await build(nitro);
    await nitro.close();
  };

  await buildServer();
  project.provide('serverConfigPath', await writeServerConfig());
  project.provide('compatibilityDate', COMPATIBILITY_DATE);
  project.onTestsRerun(buildServer);
};
