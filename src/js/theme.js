/*
 * Light / dark / system theme for every extension page.
 * Loaded as a classic (non-module) script in <head> so the theme is applied
 * before the first paint (no flash). The choice lives in localStorage of the
 * extension origin, shared by the dashboard, popup and guide. No background work:
 * the system-change listener exists only while a page is open.
 */
(function () {
  'use strict';
  var KEY = 'junior-theme';
  var MODES = ['system', 'light', 'dark'];
  var LABEL = { system: 'Auto', light: 'Light', dark: 'Dark' };
  var media = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;

  function get() {
    var m;
    try { m = localStorage.getItem(KEY); } catch (e) { m = null; }
    return MODES.indexOf(m) >= 0 ? m : 'system';
  }

  function apply() {
    var mode = get();
    var dark = mode === 'dark' || (mode === 'system' && !!(media && media.matches));
    document.documentElement.dataset.theme = dark ? 'dark' : 'light';
    var buttons = document.querySelectorAll('[data-theme-toggle]');
    for (var i = 0; i < buttons.length; i++) {
      buttons[i].textContent = LABEL[mode];
      buttons[i].title = 'Theme: ' + LABEL[mode] + ' (click to change)';
      buttons[i].setAttribute('aria-label', 'Theme: ' + LABEL[mode]);
    }
  }

  function set(mode) {
    try { localStorage.setItem(KEY, mode); } catch (e) { /* storage blocked: keep in-page only */ }
    apply();
  }

  function cycle() { set(MODES[(MODES.indexOf(get()) + 1) % MODES.length]); }

  apply();
  if (media && media.addEventListener) media.addEventListener('change', apply);
  // Another open extension page changed the theme.
  window.addEventListener('storage', function (e) { if (e.key === KEY) apply(); });
  document.addEventListener('DOMContentLoaded', function () {
    apply();
    var buttons = document.querySelectorAll('[data-theme-toggle]');
    for (var i = 0; i < buttons.length; i++) buttons[i].addEventListener('click', cycle);
  });
  window.JuniorTheme = { get: get, set: set, cycle: cycle };
})();
