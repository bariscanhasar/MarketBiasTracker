export const RSS_SOURCES = [
  {
    name: "Reuters Markets",
    url: "https://feeds.reuters.com/reuters/businessNews",
    category: "macro",
  },
  {
    name: "MarketWatch",
    url: "https://feeds.marketwatch.com/marketwatch/topstories/",
    category: "macro",
  },
  {
    name: "Investing.com Gold",
    url: "https://www.investing.com/rss/news_25.rss",
    category: "gold",
  },
  {
    name: "Investing.com Forex",
    url: "https://www.investing.com/rss/news_1.rss",
    category: "forex",
  },
  {
    name: "CNBC Markets",
    url: "https://www.cnbc.com/id/20910258/device/rss/rss.html",
    category: "macro",
  },
  {
    name: "FXStreet",
    url: "https://www.fxstreet.com/rss",
    category: "forex",
  },
  {
    name: "CNBC Tech",
    url: "https://www.cnbc.com/id/19854910/device/rss/rss.html",
    category: "equity",
  },
  {
    name: "Reuters Politics",
    url: "https://feeds.reuters.com/Reuters/PoliticsNews",
    category: "politics",
  },
  {
    name: "Politico",
    url: "https://rss.politico.com/politics-news.xml",
    category: "politics",
  },
  {
    name: "AP Politics",
    url: "https://feeds.apnews.com/rss/apf-politics",
    category: "politics",
  },
  {
    name: "CoinDesk",
    url: "https://www.coindesk.com/arc/outboundfeeds/rss/",
    category: "crypto",
  },
  {
    name: "CoinTelegraph",
    url: "https://cointelegraph.com/rss",
    category: "crypto",
  },
  {
    name: "Investing.com Crypto",
    url: "https://www.investing.com/rss/news_301.rss",
    category: "crypto",
  },
];

export const TRACKED_ASSETS = [
  { symbol: "XAUUSD", name: "Gold", emoji: "🥇" },
  { symbol: "DXY", name: "Dollar Index", emoji: "💵" },
  { symbol: "EURUSD", name: "EUR/USD", emoji: "🇪🇺" },
  { symbol: "XAGUSD", name: "Silver", emoji: "🥈" },
  { symbol: "USOIL", name: "Crude Oil", emoji: "🛢️" },
  { symbol: "NQ", name: "NASDAQ Futures", emoji: "📊" },
  { symbol: "ES", name: "S&P 500 Futures", emoji: "🏦" },
  { symbol: "ETH", name: "Ethereum", emoji: "⟠" },
  { symbol: "BTC", name: "Bitcoin", emoji: "₿" },
] as const;

export type AssetSymbol = (typeof TRACKED_ASSETS)[number]["symbol"];

export const ASSET_KEYWORDS: Record<string, string[]> = {
  XAUUSD: ["gold", "xauusd", "altın", "bullion", "precious metal", "haven"],
  DXY: ["dollar", "usd", "dxy", "greenback", "dolar", "fed", "federal reserve", "fomc", "trump", "tariff", "trade war", "white house", "executive order"],
  EURUSD: ["euro", "eurusd", "eur", "ecb", "european central bank"],
  XAGUSD: ["silver", "xagusd", "gümüş"],
  USOIL: ["oil", "crude", "wti", "opec", "brent", "petroleum", "petrol"],
  NQ: ["nasdaq", "nq futures", "tech stock", "technology stock", "apple", "nvidia", "microsoft", "meta", "alphabet", "big tech", "magnificent seven", "semiconductor", "artificial intelligence"],
  ES: ["s&p 500", "s&p500", "spx", "es futures", "e-mini", "dow jones", "equities", "stock market", "wall street", "risk appetite", "risk-on", "risk-off", "equity market"],
  ETH: ["ethereum", "eth", "ether", "defi", "smart contract", "altcoin", "web3", "staking", "layer 2", "eip"],
  BTC: ["bitcoin", "btc", "satoshi", "halving", "crypto", "cryptocurrency", "digital asset", "spot etf", "institutional", "michael saylor", "blackrock bitcoin"],
};
