/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./src/**/*.{html,ts}",
  ],
  theme: {
    extend: {
      colors: {
        farm: {
          'dark-green': '#2d5016',
          'fresh-green': '#6ba547',
          'dark-brown': '#5a4a3a',
          'light-brown': '#8b6f47',
          'warm-beige': '#f5f3f0',
          'light-beige': '#d4ccc7',
          'text-dark': '#333333',
          'text-light': '#666666',
        },
      },
      fontFamily: {
        'sans': ['Inter', 'Poppins', 'system-ui', 'sans-serif'],
        'serif': ['Playfair Display', 'serif'],
      },
      spacing: {
        'section': '4rem',
      },
    },
  },
  plugins: [],
}
