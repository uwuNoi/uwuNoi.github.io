import { createGenesis } from './genesis.js';
let show;
onmessage = ({ data: [name, value] }) => {
  if (name === 'start') show = createGenesis(value.canvas, { ...value, done: () => postMessage('done') });
  else show?.[name](value);
};
postMessage('ready');
