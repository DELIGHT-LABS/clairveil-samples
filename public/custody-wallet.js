import { createKeplrChainWalletAdapter, createEip1193ChainWalletAdapter } from 'clairveiljs/chain-wallet';
import { selectMetaMaskProvider, connectedMetaMaskProvider } from './metamask-provider.js';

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

// Chain adapters own ordinary-wallet calls; this module never holds privacy keys.
export function createCustodyWallet(profile, page = window) {
  let adapter;
  return {
    async connect() {
      if (profile.transport === 'cosmos') {
        if (!page.keplr) throw new Error('이 브라우저 프로필에 Keplr를 설치하세요.');
        await page.keplr.experimentalSuggestChain(cosmosChainInfo(profile, page.location.origin));
        adapter = createKeplrChainWalletAdapter({ keplr: page.keplr, chainId: profile.chainId, accountPrefix: profile.prefix });
      } else {
        const provider = await selectMetaMaskProvider(page);
        const currentChain = await provider.request({ method: 'eth_chainId' });
        if (BigInt(currentChain) !== BigInt(profile.evmChainId)) {
          const switchChain = () => provider.request({ method: 'wallet_switchEthereumChain', params: [{ chainId: profile.evmChainId }] });
          try { await switchChain(); }
          catch (error) {
            if (error?.code !== 4902) throw error;
            await provider.request({ method: 'wallet_addEthereumChain', params: [{
              chainId: profile.evmChainId, chainName: 'CC004 Local EVM',
              nativeCurrency: { name: 'Local test', symbol: 'TEST', decimals: 18 }, rpcUrls: [profile.evmRpc]
            }] });
            await switchChain();
          }
        }
        adapter = createEip1193ChainWalletAdapter({ provider, chainId: profile.evmChainId });
      }
      return adapter.connect();
    },
    getActor: () => adapter.getActor(),
    signDirect: (...args) => adapter.signDirect(...args),
    sendTransaction: (...args) => adapter.sendTransaction(...args)
  };
}

export function watchCustodyWallet(page, invalidate, transport = 'cosmos') {
  const provider = transport === 'evm' ? connectedMetaMaskProvider(page) : undefined;
  if (transport === 'cosmos') page.addEventListener('keplr_keystorechange', invalidate);
  provider?.on?.('accountsChanged', invalidate);
  provider?.on?.('chainChanged', invalidate);
  return () => {
    page.removeEventListener('keplr_keystorechange', invalidate);
    provider?.removeListener?.('accountsChanged', invalidate);
    provider?.removeListener?.('chainChanged', invalidate);
  };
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
