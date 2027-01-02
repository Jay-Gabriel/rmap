module.exports = {
  expo: {
    name: 'RMap',
    slug: 'rmap',
    version: '0.1.0',
    scheme: 'rmap',
    web: {
      bundler: 'metro',
      output: 'single',
      lang: 'vi',
      favicon: './assets/chibi/rmap-logo.png',
    },
    experiments: process.env.EXPO_BASE_URL
      ? { baseUrl: process.env.EXPO_BASE_URL }
      : undefined,
    plugins: ['expo-router'],
  },
};
