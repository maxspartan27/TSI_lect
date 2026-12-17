// Конфіг Tailwind для лекції 2 (перенесено з inline tailwind.config)
const cfg = {
      theme: {
        extend: {
          fontFamily: {
            sans: ['"Inter"', 'system-ui', 'sans-serif'],
            display: ['"Space Grotesk"', '"Inter"', 'sans-serif'],
            mono: ['"JetBrains Mono"', 'ui-monospace', 'monospace'],
          }
        }
      }
    };
module.exports = { content: [__dirname + '/../../lectures/module-1/lecture-02.html'], ...cfg };
