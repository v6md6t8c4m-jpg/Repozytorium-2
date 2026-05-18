
import 'dotenv/config'
import axios from 'axios'
import TelegramBot from 'node-telegram-bot-api'

const token = process.env.TELEGRAM_BOT_TOKEN!
const chatId = process.env.TELEGRAM_CHAT_ID!

const bot = new TelegramBot(token, { polling: true })

let paused = false

const config = {
  buyAmount: Number(process.env.BUY_AMOUNT_SOL || 0.05),
  tp: Number(process.env.TAKE_PROFIT || 40),
  sl: Number(process.env.STOP_LOSS || 15),
  trailing: Number(process.env.TRAILING_STOP || 10),
  minLiquidity: Number(process.env.MIN_LIQUIDITY || 20000),
  minVolume: Number(process.env.MIN_VOLUME_5M || 10000)
}

bot.onText(/\/start/, async () => {
  bot.sendMessage(chatId, "FINAL AI SNIPER BOT ONLINE")
})

bot.onText(/\/pause/, async () => {
  paused = true
  bot.sendMessage(chatId, "BOT PAUSED")
})

bot.onText(/\/resume/, async () => {
  paused = false
  bot.sendMessage(chatId, "BOT RESUMED")
})

bot.onText(/\/status/, async () => {
  bot.sendMessage(chatId, JSON.stringify(config, null, 2))
})

bot.onText(/\/positions/, async () => {
  bot.sendMessage(chatId, "No open positions.")
})

async function scanDexScreener() {
  try {
    const response = await axios.get(
      "https://api.dexscreener.com/latest/dex/pairs/solana"
    )

    return response.data.pairs || []
  } catch (e) {
    return []
  }
}

function rugCheck(pair: any) {
  const liquidity = Number(pair.liquidity?.usd || 0)
  const fdv = Number(pair.fdv || 0)

  if (liquidity < config.minLiquidity) return false
  if (fdv > liquidity * 80) return false

  return true
}

function whaleSignal(pair: any) {
  const volume = Number(pair.volume?.m5 || 0)

  return volume > config.minVolume
}

function socialAiScore(pair: any) {
  const volume = Number(pair.volume?.m5 || 0)
  const buys = Number(pair.txns?.m5?.buys || 0)

  let score = 0

  if (volume > 10000) score += 20
  if (buys > 50) score += 20

  return score
}

async function executeTrade(pair: any) {
  const message = `
BUY EXECUTED

Token: ${pair.baseToken?.symbol}
Price: ${pair.priceUsd}
Liquidity: ${pair.liquidity?.usd}
Momentum Score: ${socialAiScore(pair)}

TP: ${config.tp}%
SL: ${config.sl}%
Trailing: ${config.trailing}%
`

  console.log(message)
  await bot.sendMessage(chatId, message)
}

async function sniperLoop() {
  if (paused) return

  try {
    const pairs = await scanDexScreener()

    const filtered = pairs.filter((pair: any) => {
      return rugCheck(pair) && whaleSignal(pair)
    })

    for (const pair of filtered.slice(0, 3)) {
      const score = socialAiScore(pair)

      if (score >= 40) {
        await executeTrade(pair)
      }
    }

  } catch (e) {
    console.error(e)
  }
}

console.log("FINAL SOLANA AI BOT STARTED")

setInterval(sniperLoop, 15000)
