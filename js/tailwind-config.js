tailwind.config = {
  theme: {
    extend: {
      colors: {
        cobalt: { 800: '#0F3D75', 900: '#0B2D59', 950: '#071F3E' },
        azure: { 50: '#EEF6FF', 100: '#DCEBFF', 200: '#B8DAFF', 400: '#4EA4FF', 500: '#128BFF', 600: '#0A70D6' },
        tealbrand: '#0D9488',
        emeraldbrand: { 50: '#ECFDF5', 500: '#10B981', 600: '#059669' },
        ice: '#F4F8FC',
        coolborder: '#DCE7F3',
        slatecopy: '#4E627A',
        ink: '#0F172A'
      },
      fontFamily: {
        display: ['Outfit', 'Hind Siliguri', 'sans-serif'],
        sans: ['Plus Jakarta Sans', 'Hind Siliguri', 'sans-serif'],
        bn: ['Hind Siliguri', 'Plus Jakarta Sans', 'sans-serif']
      },
      boxShadow: {
        'cool-sm': '0 4px 14px -4px rgba(11, 45, 89, 0.08)',
        'cool-lg': '0 20px 50px -18px rgba(11, 45, 89, 0.16)'
      }
    }
  }
};
