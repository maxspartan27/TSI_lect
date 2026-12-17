// Конфіг Tailwind для лекції 23 (перенесено з inline tailwind.config)
const cfg = {
      theme: {
        extend: {
          fontFamily: {
            sans: ['Inter', 'sans-serif'],
            mono: ['JetBrains Mono', 'monospace'],
          }
        }
      }
    };
module.exports = { content: [__dirname + '/../../lectures/module-4/lecture-23.html'], ...cfg };
