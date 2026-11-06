(async () => {
  async function fps() {
    let n = 0;
    const end = performance.now() + 2000;
    await new Promise((resolve) => {
      function frame() {
        n++;
        if (performance.now() < end) {
          requestAnimationFrame(frame);
        } else {
          resolve();
        }
      }
      requestAnimationFrame(frame);
    });
    return Math.round(n / 2);
  }

  const style = document.createElement('style');
  document.head.append(style);

  const steps = [
    ['baseline', ''],
    ['- embers', '.menu-embers{display:none!important}'],
    ['- glow', '.menu-glow{display:none!important}'],
    ['- curtain', '.menu-curtain{display:none!important}'],
    ['- vignette', '#menu::before{display:none!important}'],
    ['- button glow filter', '.menu-actions{filter:none!important}'],
    ['- logo shadow', '.menu-logo-main::before{display:none!important}'],
    ['- text shadows', '#menu *{text-shadow:none!important}'],
    ['- logo gradient text', '.menu-logo-main span{background:none!important;color:#e9c46a!important}'],
    ['- whole menu', '#menu{display:none!important}'],
  ];

  const results = [];
  let css = '';
  for (const [name, rule] of steps) {
    css += rule;
    style.textContent = css;
    await new Promise((resolve) => setTimeout(resolve, 300));
    results.push({ step: name, fps: await fps() });
  }

  style.remove();
  console.table(results);
})();
