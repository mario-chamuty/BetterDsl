// Firefox exposes the promise-based API as `browser`, Chrome as `chrome`.
const api = globalThis.browser ?? globalThis.chrome;

const DEFAULTS = {
  enabled: true, // off leaves the site untouched
  design: 'modern', // a stylesheet in src/designs/, scoped by html.bdsl-design-<name>
  theme: 'auto', // 'auto' follows the OS, or 'light' / 'dark'
  wideArticles: false, // Moderný: articles and discussions use the full width, not a reading column
  hideComments: true, // hide comments whose author matches a pattern in `blocked`
  hideMode: 'collapse', // 'collapse' leaves a placeholder, 'thread' also hides all replies
  blocked: ['syntaxterror'], // author patterns, see parsePattern()
};

// One line of the blocked list. "/source/flags" is a regular expression; anything
// else matches anywhere in the author's name, ignoring case. Returns the Error for
// an invalid regular expression. The g and y flags are dropped: they make test()
// remember its last position, so the same name would match only every other time.
function parsePattern(line) {
  const literal = line.match(/^\/(.+)\/([a-z]*)$/);
  try {
    return literal
      ? new RegExp(literal[1], literal[2].replace(/[gy]/g, ''))
      : new RegExp(RegExp.escape(line), 'i');
  } catch (error) {
    return error;
  }
}
