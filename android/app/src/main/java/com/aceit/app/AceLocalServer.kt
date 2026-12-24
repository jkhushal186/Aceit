package com.aceit.app

import android.content.Context
import fi.iki.elonen.NanoHTTPD
import org.json.JSONArray
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL
import java.net.URLEncoder
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import java.util.concurrent.ConcurrentHashMap
import java.util.concurrent.Executors
import java.util.concurrent.TimeUnit
import java.util.zip.GZIPInputStream

/**
 * Local HTTP origin for the unmodified ACE IT React app.
 * It serves the Vite build from assets/web and mirrors the original Express API.
 */
class AceLocalServer(context: Context) : NanoHTTPD("127.0.0.1", PORT) {
    private val app = context.applicationContext
    private data class Cache(val until: Long, val body: JSONObject)
    private val quotesCache = ConcurrentHashMap<String, Cache>()
    private val chartsCache = ConcurrentHashMap<String, Cache>()
    private val searchCache = ConcurrentHashMap<String, Cache>()
    private val newsCache = ConcurrentHashMap<String, Cache>()
    private val quotePool = Executors.newFixedThreadPool(8) { r -> Thread(r, "ace-yahoo-quotes").apply { isDaemon = true } }
    @Volatile private var bseCache: Pair<Long, List<JSONObject>>? = null

    override fun serve(session: IHTTPSession): Response = try {
        if (session.uri.startsWith("/api/")) api(session) else webAsset(session.uri)
    } catch (e: Exception) {
        json(JSONObject().put("error", e.message ?: "Request failed"), Response.Status.INTERNAL_ERROR)
    }

    private fun api(session: IHTTPSession): Response {
        fun p(key: String, default: String = "") =
            session.parameters[key]?.firstOrNull()?.takeIf { it.isNotBlank() } ?: default
        return when (session.uri) {
            "/api/quotes" -> quotes(p("symbols"))
            "/api/chart" -> chart(p("symbol"), p("tf", "1D"))
            "/api/search" -> search(p("q"))
            "/api/news" -> news(p("q"))
            "/api/bse-directory" -> bseDirectory(p("q"), p("group", "ALL"), p("offset").toIntOrNull() ?: 0, p("limit").toIntOrNull() ?: 60)
            else -> json(JSONObject().put("error", "Not found"), Response.Status.NOT_FOUND)
        }
    }

    private fun webAsset(path: String): Response {
        val file = path.removePrefix("/").ifBlank { "index.html" }
        if (file.split('/').any { it == ".." } || file.contains('\\')) {
            return newFixedLengthResponse(Response.Status.FORBIDDEN, "text/plain", "Forbidden")
        }
        val stream = try { app.assets.open("web/$file") } catch (_: Exception) { app.assets.open("web/index.html") }
        val ext = file.substringAfterLast('.', "").lowercase(Locale.US)
        val mime = when (ext) {
            "html" -> "text/html; charset=utf-8"
            "js", "mjs" -> "text/javascript; charset=utf-8"
            "css" -> "text/css; charset=utf-8"
            "json", "map" -> "application/json; charset=utf-8"
            "svg" -> "image/svg+xml"
            "png" -> "image/png"
            "jpg", "jpeg" -> "image/jpeg"
            "webp" -> "image/webp"
            "gif" -> "image/gif"
            "woff" -> "font/woff"
            "woff2" -> "font/woff2"
            "ttf" -> "font/ttf"
            "ico" -> "image/x-icon"
            else -> "application/octet-stream"
        }
        return newChunkedResponse(Response.Status.OK, mime, stream).apply {
            addHeader("Cache-Control", if (file == "index.html") "no-cache" else "public, max-age=86400")
        }
    }

    private fun json(body: JSONObject, status: Response.IStatus = Response.Status.OK): Response =
        newFixedLengthResponse(status, "application/json; charset=utf-8", body.toString()).apply {
            addHeader("Cache-Control", "no-store")
            addHeader("Access-Control-Allow-Origin", "*")
        }

    private fun encoded(s: String) = URLEncoder.encode(s, "UTF-8").replace("+", "%20")

    private fun getJson(url: String, timeout: Int = 7500): JSONObject? {
        var c: HttpURLConnection? = null
        return try {
            c = (URL(url).openConnection() as HttpURLConnection).apply {
                requestMethod = "GET"
                connectTimeout = timeout
                readTimeout = timeout
                instanceFollowRedirects = true
                setRequestProperty("User-Agent", USER_AGENT)
                setRequestProperty("Accept", "application/json")
            }
            if (c.responseCode !in 200..299) return null
            c.inputStream.bufferedReader(Charsets.UTF_8).use { JSONObject(it.readText()) }
        } catch (_: Exception) {
            null
        } finally {
            c?.disconnect()
        }
    }

    private fun cached(map: ConcurrentHashMap<String, Cache>, key: String): JSONObject? =
        map[key]?.takeIf { it.until > System.currentTimeMillis() }?.body

    private fun quotes(raw: String): Response {
        val symbols = raw.split(',').map { it.trim() }.filter { it.matches(SYMBOL) }.distinct().take(100)
        val out = JSONObject()
        val tasks = symbols.map { symbol ->
            symbol to quotePool.submit<JSONObject?> {
                cached(quotesCache, symbol) ?: fetchQuote(symbol)?.also {
                    quotesCache[symbol] = Cache(System.currentTimeMillis() + 10_000L, it)
                }
            }
        }
        tasks.forEach { (symbol, task) ->
            val body = try { task.get(9, TimeUnit.SECONDS) } catch (_: Exception) { null }
            if (body != null) out.put(symbol, body)
        }
        return json(JSONObject().put("quotes", out).put("count", out.length()).put("updatedAt", System.currentTimeMillis()))
    }

    private fun fetchQuote(symbol: String): JSONObject? {
        val root = getJson("https://query1.finance.yahoo.com/v8/finance/chart/${encoded(symbol)}?interval=5m&range=1d") ?: return null
        val result = root.optJSONObject("chart")?.optJSONArray("result")?.optJSONObject(0) ?: return null
        val meta = result.optJSONObject("meta") ?: return null
        val price = meta.optDouble("regularMarketPrice", Double.NaN)
        if (!price.isFinite() || price <= 0.0) return null
        val previous = meta.optDouble("previousClose", meta.optDouble("chartPreviousClose", price)).takeIf { it > 0 } ?: price
        val candle = result.optJSONObject("indicators")?.optJSONArray("quote")?.optJSONObject(0)
        val open = meta.optDouble("regularMarketOpen", Double.NaN).takeIf { it.isFinite() && it > 0 }
            ?: numeric(candle?.optJSONArray("open")).firstOrNull() ?: previous
        val high = meta.optDouble("regularMarketDayHigh", Double.NaN).takeIf { it.isFinite() && it > 0 }
            ?: numeric(candle?.optJSONArray("high")).maxOrNull() ?: price
        val low = meta.optDouble("regularMarketDayLow", Double.NaN).takeIf { it.isFinite() && it > 0 }
            ?: numeric(candle?.optJSONArray("low")).minOrNull() ?: price
        val change = price - previous
        return JSONObject()
            .put("symbol", symbol).put("price", r2(price)).put("open", r2(open))
            .put("high", r2(maxOf(high, price))).put("low", r2(minOf(low, price)))
            .put("prevClose", r2(previous)).put("change", r2(change))
            .put("changePercent", if (previous > 0) r2(change / previous * 100.0) else 0.0)
            .put("volume", meta.optLong("regularMarketVolume", 0L))
            .put("currency", if (meta.optString("currency") == "USD") "$" else "₹")
            .put("exchange", meta.optString("exchangeName").ifBlank { exchangeFor(symbol) })
            .put("marketState", meta.optString("marketState", "UNKNOWN"))
            .put("timestamp", meta.optLong("regularMarketTime", System.currentTimeMillis() / 1000L))
    }

    private fun chart(symbol: String, tf: String): Response {
        if (!symbol.matches(SYMBOL)) return json(JSONObject().put("error", "Invalid symbol").put("candles", JSONArray()), Response.Status.BAD_REQUEST)
        val key = "$symbol:$tf"
        val body = cached(chartsCache, key) ?: fetchChart(symbol, tf)?.also {
            chartsCache[key] = Cache(System.currentTimeMillis() + 15_000L, it)
        }
        return json(body ?: JSONObject().put("symbol", symbol).put("tf", tf).put("candles", JSONArray()))
    }

    private fun fetchChart(symbol: String, tf: String): JSONObject? {
        val (range, interval) = when (tf) {
            "1m" -> "1d" to "1m"
            "5m" -> "5d" to "5m"
            "15m" -> "5d" to "15m"
            "30m" -> "1mo" to "30m"
            "1H" -> "1mo" to "60m"
            "4H" -> "3mo" to "60m"
            "1D" -> "1y" to "1d"
            "1W" -> "2y" to "1wk"
            "1M" -> "5y" to "1mo"
            "3M" -> "3mo" to "1d"
            "1Y" -> "1y" to "1d"
            "All" -> "5y" to "1wk"
            else -> "1d" to "5m"
        }
        val root = getJson("https://query1.finance.yahoo.com/v8/finance/chart/${encoded(symbol)}?interval=$interval&range=$range", 10_000) ?: return null
        val result = root.optJSONObject("chart")?.optJSONArray("result")?.optJSONObject(0) ?: return null
        val ts = result.optJSONArray("timestamp") ?: return null
        val q = result.optJSONObject("indicators")?.optJSONArray("quote")?.optJSONObject(0) ?: return null
        val opens = q.optJSONArray("open")
        val highs = q.optJSONArray("high")
        val lows = q.optJSONArray("low")
        val closes = q.optJSONArray("close")
        val volumes = q.optJSONArray("volume")
        val pattern = when (range) { "1d" -> "HH:mm"; "5d", "1mo" -> "dd MMM HH:mm"; else -> "dd MMM" }
        val fmt = SimpleDateFormat(pattern, Locale.US)
        val rows = JSONArray()
        for (i in maxOf(0, ts.length() - 260) until ts.length()) {
            val o = opens?.optDouble(i, Double.NaN) ?: Double.NaN
            val h = highs?.optDouble(i, Double.NaN) ?: Double.NaN
            val l = lows?.optDouble(i, Double.NaN) ?: Double.NaN
            val c = closes?.optDouble(i, Double.NaN) ?: Double.NaN
            if (!o.isFinite() || !h.isFinite() || !l.isFinite() || !c.isFinite()) continue
            rows.put(JSONObject().put("time", fmt.format(Date(ts.optLong(i) * 1000L)))
                .put("open", r2(o)).put("high", r2(h)).put("low", r2(l)).put("close", r2(c))
                .put("volume", volumes?.optLong(i, 0L) ?: 0L))
        }
        return JSONObject().put("symbol", symbol).put("tf", tf).put("candles", rows).put("updatedAt", System.currentTimeMillis())
    }

    private fun search(query: String): Response {
        val q = query.trim().take(48)
        if (q.length < 2) return json(JSONObject().put("results", JSONArray()))
        val key = q.lowercase(Locale.US)
        cached(searchCache, key)?.let { return json(it) }
        val root = getJson("https://query1.finance.yahoo.com/v1/finance/search?q=${encoded(q)}&quotesCount=14&newsCount=0")
            ?: return json(JSONObject().put("results", JSONArray()))
        val quotes = root.optJSONArray("quotes") ?: JSONArray()
        val allowed = setOf("EQUITY", "ETF", "INDEX", "CRYPTOCURRENCY", "FUTURE")
        val rows = JSONArray()
        for (i in 0 until quotes.length()) {
            val row = quotes.optJSONObject(i) ?: continue
            val symbol = row.optString("symbol")
            val type = row.optString("quoteType")
            if (!symbol.matches(SYMBOL) || type !in allowed) continue
            val clean = symbol.replace(Regex("\\.(NS|BO)$", RegexOption.IGNORE_CASE), "")
                .replace(Regex("-USD$", RegexOption.IGNORE_CASE), "/USDT")
            val exchange = when {
                symbol.endsWith(".NS", true) -> "NSE"
                symbol.endsWith(".BO", true) -> "BSE"
                else -> row.optString("exchDisp", row.optString("exchange", "MARKET"))
            }
            rows.put(JSONObject().put("yahooSymbol", symbol).put("symbol", clean)
                .put("name", row.optString("shortname").ifBlank { row.optString("longname", clean) })
                .put("exchange", exchange).put("quoteType", type))
            if (rows.length() >= 12) break
        }
        val body = JSONObject().put("results", rows)
        searchCache[key] = Cache(System.currentTimeMillis() + 60_000L, body)
        return json(body)
    }

    private fun news(query: String): Response {
        val q = query.trim().take(64)
        if (q.isBlank()) return json(JSONObject().put("items", JSONArray()))
        val key = q.lowercase(Locale.US)
        cached(newsCache, key)?.let { return json(it) }
        val root = getJson("https://query1.finance.yahoo.com/v1/finance/search?q=${encoded(q)}&quotesCount=0&newsCount=6")
            ?: return json(JSONObject().put("items", JSONArray()))
        val news = root.optJSONArray("news") ?: JSONArray()
        val items = JSONArray()
        for (i in 0 until minOf(news.length(), 6)) {
            val row = news.optJSONObject(i) ?: continue
            val title = row.optString("title")
            val link = row.optString("link")
            if (title.isBlank() || !(link.startsWith("https://") || link.startsWith("http://"))) continue
            val resolutions = row.optJSONObject("thumbnail")?.optJSONArray("resolutions")
            val image = (0 until (resolutions?.length() ?: 0)).mapNotNull { resolutions?.optJSONObject(it) }
                .firstOrNull { it.optInt("width", 0) >= 300 }?.optString("url")
                ?: resolutions?.optJSONObject(0)?.optString("url").orEmpty()
            val item = JSONObject().put("id", row.optString("uuid", "$key-$i"))
                .put("title", title).put("publisher", row.optString("publisher", "Market Wire"))
                .put("link", link).put("publishedAt", row.optLong("providerPublishTime", System.currentTimeMillis() / 1000L))
            if (image.startsWith("http")) item.put("thumbnail", image)
            items.put(item)
        }
        val body = JSONObject().put("items", items)
        newsCache[key] = Cache(System.currentTimeMillis() + 120_000L, body)
        return json(body)
    }

    private fun bseDirectory(query: String, groupParam: String, offsetParam: Int, limitParam: Int): Response {
        val rows = try {
            bseCache?.takeIf { it.first > System.currentTimeMillis() }?.second ?: loadBseMaster().also {
                bseCache = (System.currentTimeMillis() + 12 * 60 * 60 * 1000L) to it
            }
        } catch (_: Exception) {
            return json(JSONObject().put("total", 0).put("filteredTotal", 0).put("offset", 0)
                .put("limit", 60).put("groupCounts", JSONObject()).put("items", JSONArray())
                .put("error", "Unable to load BSE directory"), Response.Status.INTERNAL_ERROR)
        }
        val group = groupParam.trim().uppercase(Locale.US).ifBlank { "ALL" }
        val q = query.trim().lowercase(Locale.US).take(64)
        var filtered = rows.filter { group == "ALL" || it.optString("group") == group }
        if (q.isNotBlank()) filtered = filtered.filter {
            it.optString("symbol").lowercase(Locale.US).contains(q) ||
                it.optString("name").lowercase(Locale.US).contains(q) ||
                it.optString("scripCode").contains(q) || it.optString("isin").lowercase(Locale.US).contains(q)
        }.sortedWith(compareBy<JSONObject> {
            val s = it.optString("symbol").lowercase(Locale.US)
            when { s == q -> 0; s.startsWith(q) -> 1; it.optString("name").lowercase(Locale.US).startsWith(q) -> 2; else -> 3 }
        }.thenBy { it.optString("symbol") })
        val offset = offsetParam.coerceAtLeast(0)
        val limit = limitParam.coerceIn(1, 200)
        val groups = JSONObject()
        rows.groupingBy { it.optString("group") }.eachCount().forEach { (k, v) -> groups.put(k, v) }
        val items = JSONArray()
        filtered.drop(offset).take(limit).forEach { items.put(it) }
        return json(JSONObject().put("total", rows.size).put("filteredTotal", filtered.size)
            .put("offset", offset).put("limit", limit).put("groupCounts", groups)
            .put("items", items).put("source", "BSE Master"))
    }

    private fun loadBseMaster(): List<JSONObject> {
        val c = URL("https://assets.upstox.com/market-quote/instruments/exchange/BSE.json.gz").openConnection() as HttpURLConnection
        c.connectTimeout = 15_000
        c.readTimeout = 25_000
        c.setRequestProperty("User-Agent", USER_AGENT)
        try {
            if (c.responseCode !in 200..299) error("BSE master HTTP ${c.responseCode}")
            val text = GZIPInputStream(c.inputStream).bufferedReader(Charsets.UTF_8).use { it.readText() }
            val raw = JSONArray(text)
            val seen = HashSet<String>()
            val rows = mutableListOf<JSONObject>()
            val groupRank = mapOf("A" to 0, "B" to 1, "X" to 2, "T" to 3, "M" to 4, "XT" to 5, "MT" to 6, "Z" to 7, "P" to 8, "E" to 9, "IF" to 10, "MS" to 11, "ZP" to 12, "TS" to 13, "R" to 14)
            for (i in 0 until raw.length()) {
                val r = raw.optJSONObject(i) ?: continue
                if (r.optString("segment") != "BSE_EQ") continue
                val group = r.optString("instrument_type").uppercase(Locale.US).trim()
                if (group.isBlank() || group == "F" || group == "G") continue
                val symbol = r.optString("trading_symbol").trim()
                val code = r.optString("exchange_token").trim()
                val isin = r.optString("isin").trim()
                val key = isin.ifBlank { "$symbol:$code" }
                if (symbol.isBlank() || code.isBlank() || !seen.add(key)) continue
                rows.add(JSONObject().put("scripCode", code).put("symbol", symbol)
                    .put("name", r.optString("name", symbol)).put("isin", isin)
                    .put("group", group).put("yahooSymbol", "$symbol.BO"))
            }
            return rows.sortedWith(compareBy<JSONObject> { groupRank[it.optString("group")] ?: 99 }.thenBy { it.optString("symbol") })
        } finally {
            c.disconnect()
        }
    }

    private fun numeric(array: JSONArray?): List<Double> {
        if (array == null) return emptyList()
        return (0 until array.length()).mapNotNull { i -> array.optDouble(i, Double.NaN).takeIf { it.isFinite() } }
    }

    private fun r2(value: Double) = kotlin.math.round(value * 100.0) / 100.0
    private fun exchangeFor(symbol: String) = when {
        symbol.endsWith(".NS", true) -> "NSE"
        symbol.endsWith(".BO", true) -> "BSE"
        symbol.contains("^NSE") -> "NSE"
        symbol.contains("^BSE") -> "BSE"
        symbol.contains("BTC-") || symbol.contains("ETH-") -> "CRYPTO"
        else -> "MARKET"
    }

    companion object {
        const val PORT = 18765
        private const val USER_AGENT = "Mozilla/5.0 (Linux; Android 15; Mobile) AppleWebKit/537.36 Chrome/126.0 Mobile Safari/537.36"
        private val SYMBOL = Regex("^[A-Za-z0-9.^=_-]{1,24}$")
    }
}
