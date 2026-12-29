import('tsx/esm/api').then(({ register }) => {
  register();
  return import('./server.ts');
}).catch((err) => { console.error(err); process.exit(1); });
