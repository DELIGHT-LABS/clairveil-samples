import { selectMetaMaskProvider } from './metamask-provider.js';

const selected = new WeakMap();

export async function selectEvmProvider(page, wallet = 'metamask') {
  if (wallet === 'metamask') return selectMetaMaskProvider(page);
  if (wallet !== 'keplr') throw new Error('Unsupported EVM wallet');
  const provider = page.keplr?.ethereum;
  if (typeof provider?.request !== 'function') throw new Error('Keplr EVM 제공자를 찾지 못했습니다. Keplr를 설치·활성화한 뒤 다시 연결하세요.');
  return provider;
}

// Bind only after the chain and account have been checked. A late teardown
// must not release a newer session, even when it uses the same extension.
export function bindEvmProvider(page, provider) {
  const connection = { provider };
  selected.set(page, connection);
  return () => {
    if (selected.get(page) === connection) selected.delete(page);
  };
}

export function connectedEvmProvider(page) {
  const provider = selected.get(page)?.provider;
  if (!provider) throw new Error('EVM 지갑을 먼저 연결하세요.');
  return provider;
}
