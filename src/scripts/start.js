const platform = process.argv[2];
const mode = process.argv[3];

if (platform) {
  process.env.PLATFORM = platform;
}

if (mode === 'dry') {
  process.env.DRY_RUN = 'true';
}

const { default: IntraydayMicroTrader } = await import('../main.js');
const agent = new IntraydayMicroTrader();

agent.init().catch(error => {
  console.error(error);
  process.exit(1);
});
