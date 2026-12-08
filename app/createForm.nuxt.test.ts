import { mountSuspended } from '@nuxt/test-utils/runtime';
import { DOMWrapper } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { nextTick } from 'vue';
import App from './app.vue';
import { handOffSource } from '#layers/mockup/app/utils/handOffSource';

vi.mock(
  import('#layers/mockup/app/utils/handOffSource'),
  async (importOriginal) => {
    const original = await importOriginal();

    return { ...original, handOffSource: vi.fn(original.handOffSource) };
  }
);

let mounted: Awaited<ReturnType<typeof mountSuspended>> | undefined;

const mountCreatePage = async (route = '/') => {
  mounted = await mountSuspended(App, { route, attachTo: document.body });

  return mounted;
};

const form = (label = 'Create a mockup') =>
  new DOMWrapper(document.querySelector(`main form[aria-label="${label}"]`));

const field = () =>
  form().find<HTMLInputElement>('input[aria-label="Website link or image"]');

const well = () => form().find('[data-slot="input-group"]');

const status = () => form().find('output');

const image = (type = 'image/png', size = 1024) =>
  new File([new Uint8Array(size)], 'shot.png', { type });

const upload = async (file: File) => {
  const input = form().find<HTMLInputElement>('input[type="file"]');
  Object.defineProperty(input.element, 'files', {
    configurable: true,
    value: [file]
  });
  await input.trigger('change');
};

const transfer = (files: File[], text = '') => ({
  files,
  types: files.length ? ['Files'] : ['text/plain'],
  getData: (format: string) => (format === 'text/plain' ? text : '')
});

const dispatch = (
  target: EventTarget,
  type: string,
  data: ReturnType<typeof transfer>
) => {
  const event = new Event(type, { bubbles: true, cancelable: true });
  Object.defineProperty(event, 'clipboardData', { value: data });
  Object.defineProperty(event, 'dataTransfer', { value: data });
  target.dispatchEvent(event);

  return event;
};

const submit = async (typed: string) => {
  await field().setValue(typed);
  await form().trigger('submit');
};

const onPlatform = (platform: string) => {
  vi.spyOn(navigator, 'platform', 'get').mockReturnValue(platform);
};

const help = () =>
  form()
    .findAll('p')
    .find((paragraph) => paragraph.find('kbd').exists())!;

afterEach(() => {
  vi.restoreAllMocks();
  vi.clearAllMocks();
  mounted?.unmount();
  mounted = undefined;
  document.body.innerHTML = '';
});

describe('create form', () => {
  it('offers a labelled field for a link and a Generate button', async () => {
    await mountCreatePage();

    expect(field().attributes('placeholder')).toBe(
      'Paste a link, or drop an image here'
    );
    expect(form().find('button[type="submit"]').text()).toBe('Generate');
  });

  it.each([
    ['vuejs.org', 'https://vuejs.org/'],
    ['  skuz.link  ', 'https://skuz.link/'],
    ['http://shadcn-vue.com', 'http://shadcn-vue.com/'],
    ['HTTPS://Vuejs.org/guide?x=1', 'https://vuejs.org/guide?x=1'],
    ['vuejs.org:8080/docs', 'https://vuejs.org:8080/docs'],
    ['vuejs.org:8080', 'https://vuejs.org:8080/'],
    ['vuejs.org:8080?x=1', 'https://vuejs.org:8080/?x=1']
  ])('hands %j off as %s', async (typed, href) => {
    await mountCreatePage();

    await submit(typed);

    expect(handOffSource).toHaveBeenCalledExactlyOnceWith({
      kind: 'address',
      url: href
    });
    expect(status().text()).toBe(
      "The editor isn't ready yet. Check back soon."
    );
    expect(status().classes()).not.toContain('text-destructive');
    expect(field().attributes('aria-describedby')).toBeUndefined();
  });

  it.each([
    'vuejs',
    'vue js.org',
    'ftp://vuejs.org',
    'javascript:alert(1)',
    'mailto:hi@vuejs.org',
    'mailto:123@vuejs.org',
    'https://localhost',
    'https://'
  ])('rejects %j as not a web address', async (typed) => {
    await mountCreatePage();

    await submit(typed);

    expect(handOffSource).not.toHaveBeenCalled();
    expect(status().text()).toBe(
      "That isn't a web address. Try one like vuejs.org."
    );
    expect(status().classes()).toContain('text-destructive');
    expect(status().attributes('id')).toBeTruthy();
    expect(field().attributes('aria-describedby')).toBe(
      status().attributes('id')
    );
  });

  it.each(['', '   '])(
    'asks for a Source and refocuses the field on an empty submit of %j',
    async (typed) => {
      await mountCreatePage();
      (form().find('button[type="submit"]').element as HTMLElement).focus();

      await submit(typed);

      expect(handOffSource).not.toHaveBeenCalled();
      expect(status().text()).toBe('Paste a link or add a screenshot first.');
      expect(status().classes()).toContain('text-destructive');
      expect(document.activeElement).toBe(field().element);
    }
  );

  it('clears the message once the field is edited', async () => {
    await mountCreatePage();
    await submit('vuejs');

    await field().setValue('vuejs.');

    expect(status().text()).toBe('');
  });

  it('fills the field with a Sample without submitting', async () => {
    await mountCreatePage();
    await submit('');

    const samples = form().findAll('button[type="button"]:not([aria-label])');
    await samples
      .find((sample) => sample.text() === 'vuejs.org')!
      .trigger('click');

    expect(samples.map((sample) => sample.text())).toEqual([
      'skuz.link',
      'vuejs.org',
      'shadcn-vue.com'
    ]);
    expect(field().element.value).toBe('vuejs.org');
    expect(status().text()).toBe('');
    expect(handOffSource).not.toHaveBeenCalled();
  });

  it('speaks Spanish on /es', async () => {
    await mountCreatePage('/es');
    const spanishForm = form('Crear un mockup');
    const spanishField = spanishForm.find(
      'input[aria-label="Enlace web o imagen"]'
    );

    await spanishForm.trigger('submit');
    const empty = spanishForm.find('output').text();
    await spanishField.setValue('vuejs');
    await spanishForm.trigger('submit');
    const invalid = spanishForm.find('output').text();
    await spanishField.setValue('vuejs.org');
    await spanishForm.trigger('submit');

    expect(spanishField.attributes('placeholder')).toBe(
      'Pega un enlace o suelta una imagen aquí'
    );
    expect(spanishForm.find('button[type="submit"]').text()).toBe('Generar');
    expect(spanishForm.text()).toContain('Prueba');
    expect(empty).toBe(
      'Primero pega un enlace o añade una captura de pantalla.'
    );
    expect(invalid).toBe(
      'Eso no es una dirección web. Prueba con una como vuejs.org.'
    );
    expect(spanishForm.find('output').text()).toBe(
      'El editor aún no está listo. Vuelve pronto.'
    );
  });

  it('opens a picker for PNG, JPEG and WebP from the Upload image button', async () => {
    await mountCreatePage();
    const picker = form().find<HTMLInputElement>('input[type="file"]');
    const click = vi.spyOn(picker.element, 'click');

    await form().find('button[aria-label="Upload image"]').trigger('click');

    expect(click).toHaveBeenCalledOnce();
    expect(picker.attributes('accept')).toBe('image/png,image/jpeg,image/webp');
  });

  it('hands an uploaded screenshot off to the editor', async () => {
    await mountCreatePage();
    const file = image('image/webp');

    await upload(file);

    expect(handOffSource).toHaveBeenCalledExactlyOnceWith({
      kind: 'upload',
      file
    });
    expect(vi.mocked(handOffSource).mock.results[0]?.value).toBe(
      'editorOpened'
    );
    expect(status().text()).toBe('');
    expect(status().classes()).not.toContain('text-destructive');
  });

  it.each([
    ['image/gif', 1024],
    ['image/svg+xml', 1024],
    ['application/pdf', 1024],
    ['', 1024],
    ['image/gif', 11 * 1024 * 1024]
  ])('refuses a %s file as the wrong type', async (type, size) => {
    await mountCreatePage();

    await upload(image(type, size));

    expect(handOffSource).not.toHaveBeenCalled();
    expect(status().text()).toBe(
      "That file isn't a PNG, JPG or WebP. Try another screenshot."
    );
    expect(status().classes()).toContain('text-destructive');
  });

  it.each(['image/png', 'image/jpeg', 'image/webp'])(
    'refuses a %s over 10 MB as too large',
    async (type) => {
      await mountCreatePage();

      await upload(image(type, 10 * 1024 * 1024 + 1));

      expect(handOffSource).not.toHaveBeenCalled();
      expect(status().text()).toBe(
        'That image is over 10 MB. Try a smaller screenshot.'
      );
      expect(status().classes()).toContain('text-destructive');
    }
  );

  it('takes a screenshot of exactly 10 MB', async () => {
    await mountCreatePage();
    const file = image('image/jpeg', 10 * 1024 * 1024);

    await upload(file);

    expect(handOffSource).toHaveBeenCalledExactlyOnceWith({
      kind: 'upload',
      file
    });
  });

  it('takes an image pasted anywhere on the page as an upload', async () => {
    await mountCreatePage();
    const file = image('image/png');

    const paste = dispatch(document.body, 'paste', transfer([file]));
    await nextTick();

    expect(paste.defaultPrevented).toBe(true);
    expect(handOffSource).toHaveBeenCalledExactlyOnceWith({
      kind: 'upload',
      file
    });
    expect(vi.mocked(handOffSource).mock.results[0]?.value).toBe(
      'editorOpened'
    );
    expect(status().text()).toBe('');
  });

  it('lets pasted text through to the field', async () => {
    await mountCreatePage();

    const paste = dispatch(field().element, 'paste', transfer([], 'vuejs.org'));
    await nextTick();

    expect(paste.defaultPrevented).toBe(false);
    expect(handOffSource).not.toHaveBeenCalled();
    expect(status().text()).toBe('');
  });

  it('lets a pasted file that is not an image through', async () => {
    await mountCreatePage();

    const paste = dispatch(
      document.body,
      'paste',
      transfer([image('application/pdf')])
    );
    await nextTick();

    expect(paste.defaultPrevented).toBe(false);
    expect(handOffSource).not.toHaveBeenCalled();
    expect(status().text()).toBe('');
  });

  it('explains a pasted image that is not a PNG, JPG or WebP', async () => {
    await mountCreatePage();

    dispatch(document.body, 'paste', transfer([image('image/gif')]));
    await nextTick();

    expect(handOffSource).not.toHaveBeenCalled();
    expect(status().text()).toBe(
      "That file isn't a PNG, JPG or WebP. Try another screenshot."
    );
  });

  it('shows the drag-over state while files are dragged over the page', async () => {
    await mountCreatePage();

    dispatch(document.body, 'dragenter', transfer([image()]));
    const over = dispatch(document.body, 'dragover', transfer([image()]));
    await nextTick();
    const dragging = well().attributes('data-drag');
    dispatch(document.body, 'dragleave', transfer([image()]));
    await nextTick();

    expect(over.defaultPrevented).toBe(true);
    expect(dragging).toBe('true');
    expect(well().attributes('data-drag')).toBeUndefined();
  });

  it('ignores a drag that carries no files', async () => {
    await mountCreatePage();

    dispatch(document.body, 'dragenter', transfer([], 'vuejs.org'));
    const over = dispatch(document.body, 'dragover', transfer([], 'vuejs.org'));
    await nextTick();

    expect(over.defaultPrevented).toBe(false);
    expect(well().attributes('data-drag')).toBeUndefined();
  });

  it('takes the first file dropped anywhere on the page', async () => {
    await mountCreatePage();
    const first = image('image/jpeg');

    dispatch(document.body, 'dragenter', transfer([first]));
    dispatch(document.body, 'dragover', transfer([first]));
    const drop = dispatch(
      document.body,
      'drop',
      transfer([first, image('image/gif')])
    );
    await nextTick();

    expect(drop.defaultPrevented).toBe(true);
    expect(handOffSource).toHaveBeenCalledExactlyOnceWith({
      kind: 'upload',
      file: first
    });
    expect(well().attributes('data-drag')).toBeUndefined();
    expect(vi.mocked(handOffSource).mock.results[0]?.value).toBe(
      'editorOpened'
    );
    expect(status().text()).toBe('');
  });

  it('stops listening for pastes and drops once the page is gone', async () => {
    await mountCreatePage();
    mounted?.unmount();
    mounted = undefined;

    const paste = dispatch(document.body, 'paste', transfer([image()]));
    const over = dispatch(document.body, 'dragover', transfer([image()]));
    const drop = dispatch(document.body, 'drop', transfer([image()]));

    expect(paste.defaultPrevented).toBe(false);
    expect(over.defaultPrevented).toBe(false);
    expect(drop.defaultPrevented).toBe(false);
    expect(handOffSource).not.toHaveBeenCalled();
  });

  it.each([
    ['MacIntel', '⌘ V'],
    ['iPhone', '⌘ V'],
    ['Win32', 'Ctrl V'],
    ['Linux x86_64', 'Ctrl V']
  ])('shows the paste shortcut on %s as %s', async (platform, shortcut) => {
    onPlatform(platform);
    await mountCreatePage();

    expect(help().find('kbd').text()).toBe(shortcut);
    expect(help().text()).toBe(
      `Works with any public URL or a PNG, JPG or WebP. You can also paste an image with ${shortcut} or drop it anywhere on the page.`
    );
  });

  it.each([
    ['Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)', '⌘ V'],
    ['Mozilla/5.0 (Windows NT 10.0; Win64; x64)', 'Ctrl V']
  ])(
    'reads the paste shortcut from the user agent %s when the platform is blank',
    async (userAgent, shortcut) => {
      onPlatform('');
      vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue(userAgent);
      await mountCreatePage();

      expect(help().find('kbd').text()).toBe(shortcut);
    }
  );

  it('explains screenshots in Spanish on /es', async () => {
    onPlatform('Win32');
    await mountCreatePage('/es');
    const spanishForm = form('Crear un mockup');
    const picker = spanishForm.find<HTMLInputElement>('input[type="file"]');
    const pickFile = async (file: File) => {
      Object.defineProperty(picker.element, 'files', {
        configurable: true,
        value: [file]
      });
      await picker.trigger('change');

      return spanishForm.find('output').text();
    };

    const wrongType = await pickFile(image('image/gif'));
    const tooLarge = await pickFile(image('image/png', 11 * 1024 * 1024));

    expect(spanishForm.find('button[aria-label="Subir imagen"]').text()).toBe(
      'Subir imagen'
    );
    expect(
      spanishForm
        .findAll('p')
        .find((paragraph) => paragraph.find('kbd').exists())!
        .text()
    ).toBe(
      'Funciona con cualquier URL pública o un PNG, JPG o WebP. También puedes pegar una imagen con Ctrl V o soltarla en cualquier parte de la página.'
    );
    expect(wrongType).toBe(
      'Ese archivo no es PNG, JPG ni WebP. Prueba con otra captura.'
    );
    expect(tooLarge).toBe(
      'Esa imagen pasa de 10 MB. Prueba con una captura más pequeña.'
    );
  });
});
