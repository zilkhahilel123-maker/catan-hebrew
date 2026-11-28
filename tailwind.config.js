/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Rubik', 'Heebo', 'sans-serif'],
      },
      colors: {
        wood: {
          dark: '#2a1b10',
          base: '#3b2718',
          light: '#563924',
          rim: '#75685a',
        },
        parchment: {
          light: '#faf0dc',
          base: '#f2e0be',
          dark: '#dec293',
        },
        gold: {
          light: '#ffe066',
          base: '#f5b82e',
          dark: '#c48414',
        },
      },
    },
  },
  plugins: [],
};
