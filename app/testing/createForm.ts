import { DOMWrapper, flushPromises } from '@vue/test-utils';

export const createForm = (label = 'Create a mockup') =>
  new DOMWrapper(document.querySelector(`main form[aria-label="${label}"]`));

export const formStatus = (label?: string) => createForm(label).find('output');

export const statusMessage = (label?: string) =>
  createForm(label).find('[data-slot="status-message"]');

export const statusTone = (label?: string) =>
  statusMessage(label).attributes('data-tone');

export const statusIcon = (label?: string) => {
  const icons = statusMessage(label).findAll('svg');

  return icons.length === 1 && icons[0]!.attributes('aria-hidden') === 'true'
    ? icons[0]!.classes()
    : [];
};

export const addressInput = (formLabel?: string) =>
  createForm(formLabel).find<HTMLInputElement>('input[type="url"]');

export const isFieldInvalid = () =>
  addressInput().attributes('aria-invalid') === 'true';

export const submitAddress = async (typed: string, formLabel?: string) => {
  await addressInput(formLabel).setValue(typed);
  await createForm(formLabel).trigger('submit');
};

export const generateButton = (formLabel?: string) =>
  createForm(formLabel).find<HTMLButtonElement>('button[type="submit"]');

export const addressField = (formLabel?: string) =>
  createForm(formLabel).find('[data-slot="input-group"]');

export const isFieldCapturing = () =>
  addressField().attributes('data-capturing') === 'true';

export const imageFile = ({
  type = 'image/png',
  name = 'landing.png',
  size = 1024
} = {}) => new File([new Uint8Array(size)], name, { type });

export const uploadFile = async (file: File, formLabel?: string) => {
  const input =
    createForm(formLabel).find<HTMLInputElement>('input[type="file"]');
  Object.defineProperty(input.element, 'files', {
    configurable: true,
    value: [file]
  });
  await input.trigger('change');
  await flushPromises();
};

export const fileTransfer = (files: File[], text = '') => ({
  files,
  types: files.length ? ['Files'] : ['text/plain'],
  getData: (format: string) => (format === 'text/plain' ? text : '')
});

export const dispatchTransfer = (
  target: EventTarget,
  type: string,
  data: ReturnType<typeof fileTransfer>
) => {
  const event = new Event(type, { bubbles: true, cancelable: true });
  Object.defineProperty(event, 'clipboardData', { value: data });
  Object.defineProperty(event, 'dataTransfer', { value: data });
  target.dispatchEvent(event);

  return event;
};

export const transferFile = (type: 'paste' | 'drop') => async (file: File) => {
  dispatchTransfer(document.body, type, fileTransfer([file]));
  await flushPromises();
};

export const colourSchemeChoice = (label = 'Colour scheme') => {
  const group = [
    ...document.querySelectorAll<HTMLElement>('main form [role="group"]')
  ].find((candidate) => {
    const labelId = candidate.getAttribute('aria-labelledby');

    return labelId && document.getElementById(labelId)?.textContent === label;
  });

  return new DOMWrapper(group);
};

export const colourSchemeOption = (name: string) =>
  colourSchemeChoice()
    .findAll('button')
    .find((option) => option.text() === name)!;

export const chosenColourSchemes = () =>
  colourSchemeChoice()
    .findAll('button[aria-pressed="true"]')
    .map((option) => option.text());

export const sampleButtons = () =>
  createForm().findAll(
    'button[type="button"]:not([aria-label]):not([aria-pressed])'
  );
