import type { Config } from 'tailwindcss';

const config: Config = {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        navy: {
          DEFAULT: '#172B4D',
          dark: '#0F1E36',
          muted: '#243E6B',
          tint: '#EDF1F6',
        },
        saffron: {
          DEFAULT: '#D69A35',
          dark: '#B57D20',
          tint: '#FBF4E6',
        },
        canvas: '#F7F7F4',
        surface: '#FFFFFF',
        ink: {
          DEFAULT: '#252A30',
          secondary: '#72777D',
          subtle: '#5A6066',
        },
        line: {
          DEFAULT: '#E3E5E8',
          strong: '#CFD3D8',
        },
        status: {
          active: '#1F6B45',
          'active-bg': '#EDF5F0',
          urgent: '#9F2D2D',
          'urgent-bg': '#FAEDED',
          soon: '#9A5B13',
          'soon-bg': '#FDF4E7',
          upcoming: '#2C4A7C',
          'upcoming-bg': '#EEF2F7',
          closed: '#5A6066',
          'closed-bg': '#F0F1F3',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'],
        serif: ['"Source Serif 4"', 'Georgia', 'Cambria', '"Times New Roman"', 'serif'],
      },
      borderRadius: {
        none: '0',
        sm: '2px',
        DEFAULT: '4px',
        md: '6px',
        lg: '8px',
      },
      boxShadow: {
        subtle: '0 1px 2px rgba(23, 43, 77, 0.05)',
        card: '0 1px 3px rgba(23, 43, 77, 0.07), 0 1px 2px rgba(23, 43, 77, 0.04)',
      },
      maxWidth: {
        editorial: '1240px',
      },
    },
  },
  plugins: [],
};

export default config;
