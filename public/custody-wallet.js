import { createKeplrChainWalletAdapter, createEip1193ChainWalletAdapter } from 'clairveiljs/chain-wallet';
import { bindEvmProvider, connectedEvmProvider, selectEvmProvider } from './evm-provider.js';

function cosmosChainInfo(profile, origin) {
  // Pinned cc002-local-1 bank metadata: 1 CLAIR = 10^18 uclair.
  const coin = { coinDenom: 'CLAIR', coinMinimalDenom: profile.denom, coinDecimals: 18 };
  return {
    chainId: profile.chainId,
    chainName: 'CC004 Local Cosmos',
    rpc: `${origin}/cosmos-rpc`,
    rest: `${origin}/cosmos-rest`,
    bip44: { coinType: 118 },
    bech32Config: {
      bech32PrefixAccAddr: 'clair', bech32PrefixAccPub: 'clairpub',
      bech32PrefixValAddr: 'clairvaloper', bech32PrefixValPub: 'clairvaloperpub',
      bech32PrefixConsAddr: 'clairvalcons', bech32PrefixConsPub: 'clairvalconspub'
    },
    currencies: [coin],
    feeCurrencies: [{ ...coin, gasPriceStep: { low: 0, average: 0, high: 0 } }],
    stakeCurrency: coin
  };
}

// Chain adapters verify the actor and sign. This module never holds privacy keys.
export function createCustodyWallet(profile, page = window) {
  let adapter, releaseProvider, stopWatching;
  const lifetime = new AbortController();
  function detach() {
    stopWatching?.(); stopWatching = undefined;
    releaseProvider?.(); releaseProvider = undefined;
    adapter = undefined;
  }
  return {
    async connect(choice, onChange) {
      lifetime.signal.throwIfAborted();
      let provider, candidate;
      if (profile.transport === 'cosmos') {
        const keplr = page.keplr;
        if (!keplr) throw new Error('이 브라우저 프로필에 Keplr를 설치하세요.');
        await keplr.experimentalSuggestChain(cosmosChainInfo(profile, page.location.origin));
        lifetime.signal.throwIfAborted();
        candidate = createKeplrChainWalletAdapter({ keplr, chainId: profile.chainId, accountPrefix: profile.prefix });
        await keplr.enable(profile.chainId);
      } else {
        provider = await selectEvmProvider(page, choice);
        const request = input => {
          lifetime.signal.throwIfAborted();
          return provider.request(input);
        };
        const currentChain = await request({ method: 'eth_chainId' });
        if (BigInt(currentChain) !== BigInt(profile.evmChainId)) {
          const switchChain = () => request({ method: 'wallet_switchEthereumChain', params: [{ chainId: profile.evmChainId }] });
          try { await switchChain(); }
          catch (error) {
            if (error?.code !== 4902) throw error;
            await request({ method: 'wallet_addEthereumChain', params: [{
              chainId: profile.evmChainId, chainName: 'CC004 Local EVM',
              nativeCurrency: { name: 'Local test', symbol: 'TEST', decimals: 18 }, rpcUrls: [profile.evmRpc]
            }] });
            if (BigInt(await request({ method: 'eth_chainId' })) !== BigInt(profile.evmChainId)) await switchChain();
          }
        }
        candidate = createEip1193ChainWalletAdapter({ provider: { request }, chainId: profile.evmChainId });
        await request({ method: 'eth_requestAccounts', params: [] });
      }
      lifetime.signal.throwIfAborted();
      // Switching and granting access can emit legitimate wallet events. Watch
      // continuously from the first identity read through session publication.
      detach();
      const stop = watchCustodyWallet(page, () => {
        if (stopWatching !== stop) return;
        detach();
        onChange?.();
      }, profile.transport, provider);
      stopWatching = stop;
      try {
        const actor = await candidate.getActor();
        lifetime.signal.throwIfAborted();
        if (stopWatching !== stop) throw new Error('일반 지갑의 계정 또는 체인이 변경되었습니다.');
        adapter = candidate;
        if (provider) releaseProvider = bindEvmProvider(page, provider);
        return actor;
      } catch (error) {
        if (stopWatching === stop) detach();
        throw error;
      }
    },
    dispose() { lifetime.abort(); detach(); },
    getActor: () => adapter.getActor(),
    signDirect: (...args) => adapter.signDirect(...args),
    sendTransaction: (...args) => adapter.sendTransaction(...args)
  };
}

export function watchCustodyWallet(page, invalidate, transport = 'cosmos', selectedProvider) {
  if (transport === 'cosmos') {
    page.addEventListener('keplr_keystorechange', invalidate);
    return () => page.removeEventListener('keplr_keystorechange', invalidate);
  }
  const provider = selectedProvider ?? connectedEvmProvider(page);
  if (typeof provider.on !== 'function' || typeof provider.removeListener !== 'function') {
    throw new Error('EVM 지갑의 계정 및 네트워크 변경을 감지할 수 없습니다.');
  }
  const events = ['accountsChanged', 'chainChanged', 'disconnect'];
  const stop = () => {
    for (const event of events) provider.removeListener(event, invalidate);
  };
  try {
    for (const event of events) provider.on(event, invalidate);
    return stop;
  } catch (error) {
    stop();
    throw error;
  }
}

export async function broadcastCustodyCosmos(bytes, _actor, { fetchImpl = fetch } = {}) {
  const response = await fetchImpl('/custody-broadcast', {
    method: 'POST', credentials: 'omit', redirect: 'error', signal: AbortSignal.timeout(20000),
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ tx_bytes: btoa(String.fromCharCode(...bytes)), mode: 'BROADCAST_MODE_SYNC' })
  });
  if (!response.ok) throw new Error('체인 제출 결과를 확인하지 못했습니다.');
  const result = (await response.json()).tx_response;
  // Only recognize explicit fee/funds rejection of these exact bytes at CheckTx.
  // Duplicate-cache, sequence, malformed and lost replies remain unresolved.
  if (result?.codespace === 'sdk' && [5, 13].includes(result.code) && ['0', 0].includes(result.height)
    && typeof result.txhash === 'string' && /^[0-9a-fA-F]{64}$/.test(result.txhash)) {
    const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
    const hash = Array.from(digest, byte => byte.toString(16).padStart(2, '0')).join('');
    if (result.txhash.toLowerCase() === hash) {
      throw Object.assign(new Error(`Cosmos CheckTx rejected the send: ${result.code === 5 ? 'insufficient funds' : 'insufficient fee'}.`), { cosmosCheckTxRejected: true });
    }
  }
  if (!result || Number(result.code) !== 0 || !/^[0-9a-fA-F]{64}$/.test(result.txhash)) {
    throw new Error('체인 제출 결과를 확인하지 못했습니다.');
  }
  return result.txhash;
}
