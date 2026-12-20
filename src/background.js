// Event-driven only: opens (or focuses) the dashboard tab when the toolbar icon is clicked.
// The service worker / background script is unloaded by the browser when idle.
const ext = globalThis.browser ?? globalThis.chrome;

ext.action.onClicked.addListener(async () => {
  const url = ext.runtime.getURL('dashboard.html');
  try {
    const tabs = await ext.tabs.query({ currentWindow: true });
    const open = tabs.find(t => t.url && t.url.startsWith(url));
    if (open) {
      await ext.tabs.update(open.id, { active: true });
      return;
    }
  } catch { /* fall through */ }
  await ext.tabs.create({ url });
});
