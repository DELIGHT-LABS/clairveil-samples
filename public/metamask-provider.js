// Discovery identifies an installed wallet, not a cryptographic trust boundary.
// Keep the selected provider stable for signing, reads and invalidation events.

export async function selectMetaMaskProvider(page = window) {
  const announced = new Set();
  const isKeplr = provider => provider?.isKeplr || provider === page.keplr?.ethereum;
  const onProvider = event => {
    const detail = event.detail;
    if (detail?.info?.rdns === 'io.metamask' && !isKeplr(detail.provider) && typeof detail.provider?.request === 'function') announced.add(detail.provider);
  };
  if (typeof page.addEventListener === 'function' && typeof page.dispatchEvent === 'function') {
    page.addEventListener('eip6963:announceProvider', onProvider);
    try {
      page.dispatchEvent(new (page.Event || Event)('eip6963:requestProvider'));
      await new Promise(resolve => setTimeout(resolve, 250));
    } finally { page.removeEventListener('eip6963:announceProvider', onProvider); }
  }
  if (announced.size !== 1) throw new Error(announced.size ? '여러 MetaMask 제공자가 감지되었습니다. 지갑 확장 상태를 확인하세요.' : 'MetaMask를 찾지 못했습니다. 설치·활성화한 뒤 다시 연결하세요.');
  return announced.values().next().value;
}
