module.exports = {
  ai: {
    access: () => null,
    store: { trace: 'data/trace' },
    llm: {
      default: 'private',
      models: { private: { use: require('../dist/modules/sea/agent').SeaProvider } },
    },
  },
}
