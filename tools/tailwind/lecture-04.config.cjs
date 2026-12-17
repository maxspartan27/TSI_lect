// Конфіг Tailwind для лекції 4 (перенесено з inline tailwind.config)
const cfg = {
      theme: {
        extend: {
          fontFamily: {
            sans: ['"Inter"', 'system-ui', '-apple-system', 'sans-serif'],
            mono: ['"JetBrains Mono"', 'ui-monospace', 'SFMono-Regular', 'monospace'],
          }
        }
      }
    };
module.exports = { content: [__dirname + '/../../lectures/module-1/lecture-04.html'], ...cfg };
