/**
 * TailwindCSS configuration for the SSPRO Rough Estimate application.
 *
 * This file defines a small palette of brand colours used throughout the
 * calculator UI. If you wish to tweak the look and feel of the app you
 * can adjust these values here. The configuration extends the default
 * Tailwind presets so that utility classes such as `bg-primary` and
 * `text-secondary` correspond to the SSPRO colour scheme.
 */
module.exports = {
  content: [
    './src/**/*.{js,jsx,ts,tsx}',
    './public/index.html'
  ],
  theme: {
    extend: {
      colors: {
        primary: '#1E3A8A', // deep blue
        secondary: '#FBBF24', // gold
        background: '#F9FAFB', // light gray
        card: '#FFFFFF', // white for cards
        text: '#111827' // dark gray for text
      },
      fontFamily: {
        sans: ['Inter', 'Roboto', 'sans-serif']
      }
    }
  },
  plugins: []
};