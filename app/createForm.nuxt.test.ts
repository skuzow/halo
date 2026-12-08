import { mountSuspended } from '@nuxt/test-utils/runtime';
import { DOMWrapper } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import App from './app.vue';
import { handOffSource } from '#layers/mockup/app/utils/handOffSource';

vi.mock(
  import('#layers/mockup/app/utils/handOffSource'),
  async (importOriginal) => {
    const original = await importOriginal();

    return { handOffSource: vi.fn(original.handOffSource) };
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

const status = () => form().find('[role="status"]');

const submit = async (typed: string) => {
  await field().setValue(typed);
  await form().trigger('submit');
};

afterEach(() => {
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
    ['vuejs.org:8080/docs', 'https://vuejs.org:8080/docs']
  ])('hands %j off as %s', async (typed, href) => {
    await mountCreatePage();

    await submit(typed);

    expect(handOffSource).toHaveBeenCalledExactlyOnceWith(href);
    expect(status().text()).toBe(
      "The editor isn't ready yet. Check back soon."
    );
    expect(status().classes()).not.toContain('text-destructive');
  });

  it.each([
    'vuejs',
    'vue js.org',
    'ftp://vuejs.org',
    'javascript:alert(1)',
    'mailto:hi@vuejs.org',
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

    const samples = form().findAll('button[type="button"]');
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
    const empty = spanishForm.find('[role="status"]').text();
    await spanishField.setValue('vuejs');
    await spanishForm.trigger('submit');
    const invalid = spanishForm.find('[role="status"]').text();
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
    expect(spanishForm.find('[role="status"]').text()).toBe(
      'El editor aún no está listo. Vuelve pronto.'
    );
  });
});
