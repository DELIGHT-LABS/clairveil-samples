// Discovery identifies an installed wallet, not a cryptographic trust boundary.
// Keep the selected provider stable for signing, reads and invalidation events.
const selected = new WeakMap();

export async function selectMetaMaskProvider(page = window) {
  const announced = new Set();
  const onProvider = event => {
    const detail = event.detail;
    if (detail?.info?.rdns === 'io.metamask' && typeof detail.provider?.request === 'function') announced.add(detail.provider);
  };
  if (typeof page.addEventListener === 'function' && typeof page.dispatchEvent === 'function') {
    page.addEventListener('eip6963:announceProvider', onProvider);
    try {
      page.dispatchEvent(new (page.Event || Event)('eip6963:requestProvider'));
      await new Promise(resolve => setTimeout(resolve, 250));
    } finally { page.removeEventListener('eip6963:announceProvider', onProvider); }
  }
  const injected = Array.isArray(page.ethereum?.providers) ? page.ethereum.providers : [page.ethereum];
  const candidates = announced.size ? [...announced] : [...new Set(injected.filter(provider =>
    provider?.isMetaMask === true && !provider.isRabby && !provider.isBraveWallet && !provider.isCoinbaseWallet
    && typeof provider.request === 'function'))];
  if (candidates.length !== 1) throw new Error(candidates.length ? '여러 MetaMask 제공자가 감지되었습니다. 지갑 확장 상태를 확인하세요.' : 'MetaMask를 찾지 못했습니다. 설치·활성화한 뒤 다시 연결하세요.');
  selected.set(page, candidates[0]);
  return candidates[0];
}

export function connectedMetaMaskProvider(page = window) {
  const provider = selected.get(page);
  if (!provider) throw new Error('MetaMask를 먼저 연결하세요.');
  return provider;
}
