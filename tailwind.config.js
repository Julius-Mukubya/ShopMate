/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        primary: '#000000',
        'primary-light': '#F3F4F6',
        secondary: '#374151',
        accent: '#1F2937',
        'workmate-blue': '#000000',
        'workmate-light': '#F3F4F6',
      }
    },
  },
  plugins: [],
}
