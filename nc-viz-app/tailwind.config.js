/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        'nc-blue': '#005587', // UNC Blue roughly
        'nc-red': '#CC0000',  // NC State Red roughly
        'brand-dark': '#1a202c',
      }
    },
  },
  plugins: [],
}

