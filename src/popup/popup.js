const enabledInput = document.querySelector('#enabled');
const options = document.querySelector('#options');
const designSelect = document.querySelector('#design');
const themeInputs = document.querySelectorAll('input[name="theme"]');
const wideInput = document.querySelector('#wide-articles');
const hideInput = document.querySelector('#hide-comments');
const hiding = document.querySelector('#hiding');
const modeInputs = document.querySelectorAll('input[name="hide-mode"]');
const blockedInput = document.querySelector('#blocked');
const blockedErrors = document.querySelector('#blocked-errors');
let saveTimer;

// Names the lines that are not valid regular expressions. They are saved anyway,
// so nothing typed is lost; the page skips them.
function showErrors() {
  const errors = blockedInput.value.split('\n').flatMap((line, index) => {
    const pattern = line.trim() === '' ? null : parsePattern(line.trim());
    return pattern instanceof Error ? [{ line: index + 1, message: pattern.message }] : [];
  });
  const lines = errors.map((error) => error.line).join(', ');
  blockedErrors.textContent =
    errors.length === 0 ? '' : errors.length === 1 ? `Neplatný regulárny výraz na riadku ${lines}` : `Neplatné regulárne výrazy na riadkoch ${lines}`;
  blockedErrors.title = errors.map((error) => error.message).join('\n');
  blockedInput.setAttribute('aria-invalid', errors.length > 0);
}

function saveBlocked() {
  clearTimeout(saveTimer);
  const lines = blockedInput.value.split('\n').map((line) => line.trim());
  api.storage.sync.set({ blocked: lines.filter((line) => line !== '') });
}

api.storage.sync.get(DEFAULTS).then((settings) => {
  enabledInput.checked = settings.enabled;
  options.disabled = !settings.enabled;
  designSelect.value = settings.design;
  for (const input of themeInputs) {
    input.checked = input.value === settings.theme;
  }
  wideInput.checked = settings.wideArticles;
  hideInput.checked = settings.hideComments;
  hiding.disabled = !settings.hideComments;
  for (const input of modeInputs) {
    input.checked = input.value === settings.hideMode;
  }
  blockedInput.value = settings.blocked.join('\n');
  showErrors();
});

enabledInput.addEventListener('change', () => {
  options.disabled = !enabledInput.checked;
  api.storage.sync.set({ enabled: enabledInput.checked });
});

designSelect.addEventListener('change', () => api.storage.sync.set({ design: designSelect.value }));

wideInput.addEventListener('change', () => api.storage.sync.set({ wideArticles: wideInput.checked }));

for (const input of themeInputs) {
  input.addEventListener('change', () => api.storage.sync.set({ theme: input.value }));
}

hideInput.addEventListener('change', () => {
  hiding.disabled = !hideInput.checked;
  api.storage.sync.set({ hideComments: hideInput.checked });
});

for (const input of modeInputs) {
  input.addEventListener('change', () => api.storage.sync.set({ hideMode: input.value }));
}

// storage.sync allows about two writes a second, so typing saves after a pause.
blockedInput.addEventListener('input', () => {
  showErrors();
  clearTimeout(saveTimer);
  saveTimer = setTimeout(saveBlocked, 400);
});
blockedInput.addEventListener('change', saveBlocked);
