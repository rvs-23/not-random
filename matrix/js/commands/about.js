/**
 * @file matrix/js/commands/about.js
 * Points to the home page: the same person, readable from top to bottom.
 */

export default function aboutCommand(_args, { appendToTerminal }) {
  appendToTerminal('<div>The plain version of this site (work, things built, notes): <a href="/">rvs23.dev/</a></div>');
}
