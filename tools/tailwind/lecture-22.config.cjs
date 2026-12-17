// Конфіг Tailwind для лекції 22 (перенесено з inline tailwind.config)
const cfg = {
      theme: {
        extend: {
          fontFamily: {
            sans: ['Inter', 'sans-serif'],
            mono: ['JetBrains Mono', 'monospace'],
          },
          colors: {
            bp: {
              bg: '#050b18',
              panel: '#0a1628',
              card: '#0d1d35',
              cyan: '#38bdf8',
              gold: '#fbbf24',
              rose: '#f43f5e',
              emerald: '#10b981',
            }
          }
        }
      }
    };
module.exports = { content: [__dirname + '/../../lectures/module-4/lecture-22.html'], ...cfg };
