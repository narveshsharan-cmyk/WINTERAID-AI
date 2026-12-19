/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        navy: {
          DEFAULT: '#101D35',
          light: '#1A2D4F',
          dark: '#0A1324',
        },
        ice: {
          DEFAULT: '#DCEEFF',
          soft: '#EEF6FF',
        },
        accent: {
          DEFAULT: '#3987D8',
          hover: '#2B72BD',
        },
        surface: '#F5F8FC',
        ink: '#182438',
        success: '#21966B',
        warning: '#E6A23C',
        danger: '#D94D55',
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'],
      },
      boxShadow: {
        card: '0 1px 3px rgba(16, 29, 53, 0.06), 0 1px 2px rgba(16, 29, 53, 0.04)',
        'card-hover': '0 10px 25px -5px rgba(16, 29, 53, 0.08), 0 4px 10px -2px rgba(16, 29, 53, 0.04)',
      },
    },
  },
  plugins: [],
};
