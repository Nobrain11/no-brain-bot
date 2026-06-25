import { logger } from "../lib/logger";

export interface TokenTrade {
  txHash: string;
  type: "buy" | "sell";
  amountUsd: number;
  amountToken: number;
  priceUsd: number;
  walletAddress: string;
  timestamp: number;
}

export interface TokenVolume {
  volume24h: number;
  priceUsd: number;
  priceChange24h: number;
  liquidity: number;
  marketCap: number;
}

const API_KEY = process.env.BLOCKCHAIN_API_KEY ?? "";
const BASE = "https://api.dexscreener.com/latest/dex";

export async function getTokenPairs(contractAddress: string): Promise<string | null> {
  const res = await fetch(`${BASE}/tokens/${contractAddress}`);
  if (!res.ok) return null;
  const json = (await res.json()) as { pairs?: { pairAddress: string }[] };
  return json.pairs?.[0]?.pairAddress ?? null;
}

export async function getTokenVolume(contractAddress: string): Promise<TokenVolume | null> {
  try {
    const res = await fetch(`${BASE}/tokens/${contractAddress}`);
    if (!res.ok) return null;
    const json = (await res.json()) as {
      pairs?: {
        volume?: { h24?: number };
        priceUsd?: string;
        priceChange?: { h24?: number };
        liquidity?: { usd?: number };
        fdv?: number;
      }[];
    };
    const pair = json.pairs?.[0];
    if (!pair) return null;
    return {
      volume24h: pair.volume?.h24 ?? 0,
      priceUsd: parseFloat(pair.priceUsd ?? "0"),
      priceChange24h: pair.priceChange?.h24 ?? 0,
      liquidity: pair.liquidity?.usd ?? 0,
      marketCap: pair.fdv ?? 0,
    };
  } catch (e) {
    logger.warn({ error: e }, "getTokenVolume failed");
    return null;
  }
}

export async function getRecentTrades(contractAddress: string, pairAddress?: string): Promise<TokenTrade[]> {
  if (!API_KEY) return [];
  try {
    const addr = pairAddress ?? contractAddress;
    const res = await fetch(
      `https://api.moralis.io/api/v2.2/erc20/${contractAddress}/swaps?chain=eth&limit=10`,
      { headers: { "X-API-Key": API_KEY } }
    );
    if (!res.ok) {
      logger.warn({ status: res.status }, "Moralis trades fetch failed");
      return [];
    }
    const json = (await res.json()) as {
      result?: {
        transaction_hash: string;
        transaction_type: string;
        token_amount: string;
        usd_amount: string;
        token_price: string;
        wallet_address: string;
        block_timestamp: string;
      }[];
    };
    return (json.result ?? []).map((t) => ({
      txHash: t.transaction_hash,
      type: t.transaction_type === "buy" ? "buy" : "sell",
      amountUsd: parseFloat(t.usd_amount ?? "0"),
      amountToken: parseFloat(t.token_amount ?? "0"),
      priceUsd: parseFloat(t.token_price ?? "0"),
      walletAddress: t.wallet_address,
      timestamp: new Date(t.block_timestamp).getTime(),
    }));
  } catch (e) {
    logger.warn({ error: e }, "getRecentTrades failed");
    return [];
  }
}
