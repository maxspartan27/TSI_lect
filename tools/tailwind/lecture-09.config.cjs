// Конфіг Tailwind для лекції 9 (перенесено з inline tailwind.config)
const cfg = {
      theme: {
        extend: {
          fontFamily: {
            sans: ['"Inter"', 'system-ui', '-apple-system', 'sans-serif'],
            display: ['"Plus Jakarta Sans"', '"Inter"', 'sans-serif'],
            mono: ['"JetBrains Mono"', 'ui-monospace', 'SFMono-Regular', 'monospace'],
          }
        }
      }
    };
module.exports = { content: [__dirname + '/../../lectures/module-1/lecture-09.html'], ...cfg };
